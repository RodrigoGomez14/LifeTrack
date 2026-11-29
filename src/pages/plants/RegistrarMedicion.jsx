import React, { useState, useMemo } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  Box, Typography, IconButton, TextField, Card,
  Chip, InputAdornment, Snackbar, Alert, alpha, Button,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import CloseIcon from '@mui/icons-material/Close';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import AddIcon from '@mui/icons-material/Add';
import { useUserDataSlices } from '../../hooks/useUserDataSlices';
import { addPlantActivities } from '../../services/plants';
import { AnimatedGroup, AnimatedItem, AnimatedSuccess, ReviewHeader, ReviewSection, ReviewStatGrid, ReviewStat, ReviewInfoList, ReviewInfoRow } from '../../design-system';
import { checkSearch, getDate } from '../../utils';
import PlantMultiSelect from '../../components/plants/PlantMultiSelect';
import {
  getAmbientPlants,
  getInitialPlantSelection,
  getRdwcGroups,
  isHarvestedPlant,
} from '../../components/plants/plantsHelpers';
import WizardProgressDots from '../../components/plants/WizardProgressDots';
import WizardFooter from '../../components/plants/WizardFooter';
import WizardShell from '../../components/shared/WizardShell';

const getFertilizantes = (aditives) => {
  if (!aditives?.fertilizantes) return [];
  return Object.entries(aditives.fertilizantes).map(([id, a]) => ({ id, ...a }));
};

const STEPS_TOTAL = 5;

const RegistrarMedicion = () => {
  const theme = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const userData = useUserDataSlices('plants');

  const plantId = checkSearch(location.search);
  const dateParam = new URLSearchParams(location.search).get('date') || '';

  const activePlants = useMemo(
    () => (userData?.plants?.active
      ? Object.entries(userData.plants.active).map(([id, p]) => ({ id, ...p }))
      : []),
    [userData]
  );
  const ambientes = useMemo(() => userData?.plants?.ambientes || {}, [userData]);

  const [step, setStep] = useState(0);
  const [selectedPlantIds, setSelectedPlantIds] = useState(() =>
    getInitialPlantSelection(activePlants, ambientes, plantId)
  );
  const [ph, setPh] = useState('');
  const [ec, setEc] = useState('');
  const [ppm, setPpm] = useState('');
  const [quantity, setQuantity] = useState('');
  const [selectedAditives, setSelectedAditives] = useState([]);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [savedSnapshot, setSavedSnapshot] = useState(null);
  const [snack, setSnack] = useState('');

  const filteredPlants = useMemo(
    () => getAmbientPlants(activePlants, plantId, { excludeHarvested: true }),
    [activePlants, plantId]
  );

  const originPlant = activePlants.find((p) => p.id === plantId) || null;
  const originAmbiente = originPlant?.ambienteId ? ambientes[originPlant.ambienteId] : null;
  const isRdwc = !!originAmbiente?.rdwc && !isHarvestedPlant(originPlant);
  const rdwcGroups = useMemo(() => getRdwcGroups(filteredPlants, ambientes), [filteredPlants, ambientes]);

  const fertilizantes = getFertilizantes(userData?.plants?.aditives);

  const goNext = () => setStep((s) => Math.min(s + 1, STEPS_TOTAL - 1));
  const goBack = () => setStep((s) => Math.max(s - 1, 0));

  const hasPlants = selectedPlantIds.size > 0;

  const togglePlant = (id) => {
    setSelectedPlantIds((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  // Selección en bloque para RDWC: agrega o quita todo el ambiente de una vez.
  const handleToggleGroup = (ids, select) => {
    setSelectedPlantIds((prev) => {
      const next = new Set(prev);
      ids.forEach((id) => (select ? next.add(id) : next.delete(id)));
      return next;
    });
  };

  const handleAddAditive = (aditiveId) => {
    const aditive = fertilizantes.find((a) => a.id === aditiveId);
    if (!aditive) return;
    setSelectedAditives((prev) => [
      ...prev,
      { id: aditiveId, name: aditive.name, dosis: aditive.dosis?.[0]?.name || '', brand: aditive.brand || '' },
    ]);
  };

  const handleRemoveAditive = (idx) => {
    setSelectedAditives((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = async () => {
    if (!hasPlants) return;
    setSubmitting(true);
    try {
      const data = {
        date: dateParam || getDate(),
        ...(ph ? { ph: parseFloat(ph) } : {}),
        ...(ec ? { ec: parseFloat(ec) } : {}),
        ...(ppm ? { ppm: parseInt(ppm) } : {}),
        ...(quantity ? { quantity: parseInt(quantity) } : {}),
        aditives: selectedAditives.map((a) => ({ name: a.name, dosis: a.dosis })),
        notes: notes.trim() || '',
      };
      await addPlantActivities(Array.from(selectedPlantIds), 'irrigations', data);
      setSavedSnapshot({ ph, ec, ppm, quantity, aditives: selectedAditives, notes, plantCount: selectedPlantIds.size });
    } catch (err) {

      setSnack('Error al guardar');
    }
    setSubmitting(false);
  };

  const handleLoadAnother = () => {
    setStep(0);
    setPh('');
    setEc('');
    setPpm('');
    setQuantity('');
    setSelectedAditives([]);
    setNotes('');
    setSavedSnapshot(null);
  };

  const renderSuccess = () => {
    if (!savedSnapshot) return null;
    const n = savedSnapshot;
    return (
      <AnimatedSuccess color="#00BCD4" title="¡Riego registrado!">
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          {n.plantCount > 1 ? `${n.plantCount} plantas` : '1 planta'}
        </Typography>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5, justifyContent: 'center', mb: 1 }}>
          {n.ph && <Chip label={`pH ${n.ph}`} size="small" sx={{ fontWeight: 600 }} />}
          {n.ec && <Chip label={`EC ${n.ec} mS/cm`} size="small" sx={{ fontWeight: 600 }} />}
          {n.ppm && <Chip label={`PPM ${n.ppm}`} size="small" sx={{ fontWeight: 600 }} />}
          {n.quantity && <Chip label={`${n.quantity} ml`} size="small" sx={{ fontWeight: 600 }} />}
        </Box>
        {n.aditives?.length > 0 && (
          <Typography variant="caption" color="text.disabled" sx={{ mb: 1 }}>
            + {n.aditives.length} aditivo{n.aditives.length !== 1 ? 's' : ''}
          </Typography>
        )}
        {n.notes && <Typography variant="caption" color="text.disabled" sx={{ mb: 3, maxWidth: 280 }}>"{n.notes}"</Typography>}
        <Button fullWidth variant="contained" size="large" onClick={handleLoadAnother}
          sx={{ maxWidth: 320, bgcolor: '#00BCD4', color: 'white', borderRadius: 999, py: 1.5, fontWeight: 600, textTransform: 'none', '&:hover': { bgcolor: '#0097a7' }, mt: n.notes ? 0 : 3 }}>
          Cargar otro
        </Button>
        <Button onClick={() => navigate(-1)} sx={{ mt: 1, textTransform: 'none', color: 'text.secondary' }}>Volver</Button>
      </AnimatedSuccess>
    );
  };

  const selectedPlants = activePlants.filter((p) => selectedPlantIds.has(p.id));

  return (
    <WizardShell busy={submitting} bare onBack={!savedSnapshot && step > 0 ? goBack : undefined} onClose={() => navigate(-1)} onEnter={savedSnapshot ? undefined : () => {
      if (step < STEPS_TOTAL - 1) {
        if (step === 0 && !hasPlants) return;
        goNext();
      } else if (hasPlants) handleSubmit();
    }}>
      {savedSnapshot ? (
        renderSuccess()
      ) : (
        <>
      {/* Header */}
      <Box sx={{ display: 'flex', alignItems: 'center', px: 2, py: 1.5, borderBottom: `1px solid ${theme.palette.divider}` }}>
        {step > 0 ? (
          <IconButton onClick={goBack} size="small"><ArrowBackIcon /></IconButton>
) : (
            <Box sx={{ width: 36 }} />
          )}
        <Typography variant="body2" sx={{ fontWeight: 600, flex: 1, textAlign: 'center' }}>
          {isRdwc && originAmbiente ? `Riego · Ambiente ${originAmbiente.number}` : 'Riego'}
        </Typography>
        <IconButton onClick={() => navigate(-1)} size="small" sx={{ color: 'text.secondary' }}><CloseIcon /></IconButton>
      </Box>

      <WizardProgressDots total={STEPS_TOTAL} current={step} color="#00BCD4" />

      <Box sx={{ flex: 1, overflow: 'auto', px: 3, pb: 3, display: 'flex', flexDirection: 'column', gap: 2 }}>

        {/* Step 0: Plant multi-select */}
        {step === 0 && (
          <AnimatedGroup>
            <AnimatedItem><Typography variant="caption" sx={{ fontWeight: 700, letterSpacing: 1, color: 'text.secondary', mb: 1, display: 'block' }}>
              SELECCIONÁ LAS PLANTAS
            </Typography></AnimatedItem>
            {isRdwc && originAmbiente && (
              <AnimatedItem>
                <Box
                  sx={{
                    p: 1.5,
                    mb: 1.5,
                    borderRadius: 2,
                    border: `1px solid ${alpha('#00BCD4', 0.25)}`,
                    bgcolor: alpha('#00BCD4', 0.06),
                  }}
                >
                  <Typography variant="caption" sx={{ fontWeight: 700, color: '#00BCD4', display: 'block' }}>
                    RDWC · AMBIENTE {originAmbiente.number}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    Las {filteredPlants.length} plantas comparten la solución. Se registran juntas.
                    Tocá cualquier planta para seleccionar o destildar todo el sistema.
                  </Typography>
                </Box>
              </AnimatedItem>
            )}
            <AnimatedItem>
              <PlantMultiSelect
                plants={filteredPlants}
                selectedIds={selectedPlantIds}
                onToggle={togglePlant}
                color="#00BCD4"
                rdwcGroups={rdwcGroups}
                onToggleGroup={handleToggleGroup}
              />
            </AnimatedItem>
          </AnimatedGroup>
        )}

        {/* Step 1: Measurements */}
        {step === 1 && (
          <AnimatedGroup>
            <AnimatedItem><Card variant="outlined" sx={{ p: 2, borderRadius: 2 }}>
            <Typography variant="caption" sx={{ fontWeight: 700, letterSpacing: 1, color: 'text.secondary', mb: 1.5, display: 'block' }}>MEDICIONES</Typography>
            <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap' }}>
              <TextField label="pH" type="number" value={ph} onChange={(e) => setPh(e.target.value)} size="small"
                inputProps={{ step: 0.1, inputMode: 'decimal' }}
                sx={{ flex: 1, minWidth: 80, '& .MuiOutlinedInput-root': { borderRadius: 2 } }} />
              <TextField label="EC" type="number" value={ec} onChange={(e) => setEc(e.target.value)} size="small"
                InputProps={{ endAdornment: <InputAdornment position="end"><Typography variant="caption" color="text.disabled">mS/cm</Typography></InputAdornment> }}
                inputProps={{ step: 0.1, inputMode: 'decimal' }}
                sx={{ flex: 1, minWidth: 120, '& .MuiOutlinedInput-root': { borderRadius: 2 } }} />
              <TextField label="PPM" type="number" value={ppm} onChange={(e) => setPpm(e.target.value)} size="small"
                inputProps={{ step: 10, inputMode: 'numeric' }}
                sx={{ flex: 1, minWidth: 80, '& .MuiOutlinedInput-root': { borderRadius: 2 } }} />
            </Box>
          </Card></AnimatedItem>
          </AnimatedGroup>
        )}

        {/* Step 2: Watering */}
        {step === 2 && (
          <AnimatedGroup>
            <AnimatedItem><Card variant="outlined" sx={{ p: 2, borderRadius: 2 }}>
            <Typography variant="caption" sx={{ fontWeight: 700, letterSpacing: 1, color: 'text.secondary', mb: 1.5, display: 'block' }}>RIEGO</Typography>
            <TextField label="Agua" type="number" value={quantity} onChange={(e) => setQuantity(e.target.value)} size="small" fullWidth
              InputProps={{ endAdornment: <InputAdornment position="end"><Typography variant="caption" color="text.disabled">ml</Typography></InputAdornment> }}
              inputProps={{ inputMode: 'numeric' }}
              sx={{ mb: 1.5, '& .MuiOutlinedInput-root': { borderRadius: 2 } }} />

            <Typography variant="caption" sx={{ fontWeight: 700, letterSpacing: 1, color: 'text.secondary', mb: 1, display: 'block' }}>ADITIVOS</Typography>
            {selectedAditives.map((a, idx) => (
              <Chip key={idx} label={`${a.name} · ${a.dosis}`} onDelete={() => handleRemoveAditive(idx)} size="small"
                sx={{ mr: 0.5, mb: 0.5, fontWeight: 500 }} />
            ))}

            {fertilizantes.length > 0 && (
              <Box sx={{ display: 'flex', gap: 0.5, flexWrap: 'wrap', mt: 0.5 }}>
                {fertilizantes.filter((a) => !selectedAditives.find((s) => s.id === a.id)).map((a) => (
                  <Chip key={a.id} icon={<AddIcon sx={{ fontSize: 14 }} />} label={a.name} onClick={() => handleAddAditive(a.id)} variant="outlined" size="small"
                    data-wizard-list-item=""
                    sx={{ fontWeight: 500, '&:hover': { borderColor: '#00BCD4' } }} />
                ))}
              </Box>
            )}
            {fertilizantes.length === 0 && (
               <Typography variant="caption" color="text.secondary">No hay aditivos en la biblioteca. Agregalos desde Aditivos.</Typography>
            )}
          </Card></AnimatedItem>
          </AnimatedGroup>
        )}

        {/* Step 3: Note */}
        {step === 3 && (
          <AnimatedGroup>
            <AnimatedItem><Card variant="outlined" sx={{ p: 2, borderRadius: 2 }}>
            <TextField label="Nota (opcional)" value={notes} onChange={(e) => setNotes(e.target.value)} fullWidth multiline rows={3}
              placeholder="Ej: Cambié la solución, ajusté pH..."
              sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }} />
          </Card></AnimatedItem>
          </AnimatedGroup>
        )}

        {/* Step 4: Review */}
        {step === 4 && (
          <AnimatedGroup sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
            <AnimatedItem><ReviewHeader /></AnimatedItem>

            {selectedPlants.length > 0 && (
              <AnimatedItem>
                <ReviewSection label={`PLANTAS · ${selectedPlants.length}`}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, flexWrap: 'wrap' }}>
                    {selectedPlants.map((p) => (
                      <Chip key={p.id} label={p.name} size="small"
                        sx={{ bgcolor: alpha(theme.palette.primary.main, 0.1), color: 'primary.main', fontWeight: 600 }} />
                    ))}
                  </Box>
                </ReviewSection>
              </AnimatedItem>
            )}

            <AnimatedItem>
              <ReviewSection label="MEDICIÓN">
                <ReviewStatGrid>
                  {ph && <ReviewStat label="pH" value={ph} color="#4CAF50" />}
                  {ec && <ReviewStat label="EC" value={ec} color="#2196F3" />}
                  {ppm && <ReviewStat label="PPM" value={ppm} color="#FF9800" />}
                  {quantity && <ReviewStat label="Agua" value={`${quantity} ml`} color="#00BCD4" />}
                </ReviewStatGrid>
              </ReviewSection>
            </AnimatedItem>

            {selectedAditives.length > 0 && (
              <AnimatedItem>
                <ReviewSection label="ADITIVOS">
                  <ReviewInfoList>
                    <ReviewInfoRow label="Aditivos" value={selectedAditives.length} />
                  </ReviewInfoList>
                </ReviewSection>
              </AnimatedItem>
            )}
          </AnimatedGroup>
        )}
      </Box>

      {/* Footer */}
      {step < STEPS_TOTAL - 1 ? (
        <WizardFooter
          label="Siguiente →"
          disabled={step === 0 ? !hasPlants : false}
          onClick={goNext}
          color="#00BCD4"
        />
      ) : (
        <WizardFooter
          label={`Guardar riego${selectedPlantIds.size > 1 ? ` (${selectedPlantIds.size})` : ''}`}
          disabled={!hasPlants}
          onClick={handleSubmit}
          loading={submitting}
          color="#00BCD4"
        />
      )}

      <Snackbar open={!!snack} autoHideDuration={3000} onClose={() => setSnack('')} anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}>
        <Alert severity="error" variant="filled" onClose={() => setSnack('')} sx={{ borderRadius: 2 }}>
          {snack}
        </Alert>
      </Snackbar>
        </>
      )}
    </WizardShell>
  );
};

export default RegistrarMedicion;
