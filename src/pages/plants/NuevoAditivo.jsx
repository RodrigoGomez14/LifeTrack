import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Box, Typography, IconButton, Button, TextField, Card, Checkbox,
  Chip, Snackbar, Alert, alpha, Grid,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import CloseIcon from '@mui/icons-material/Close';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import BackspaceIcon from '@mui/icons-material/BackspaceOutlined';
import SpaIcon from '@mui/icons-material/Spa';
import { AdapterDateFns } from '@mui/x-date-pickers/AdapterDateFns';
import { LocalizationProvider, DatePicker } from '@mui/x-date-pickers';
import { es } from 'date-fns/locale';
import { useUserDataSlices } from '../../hooks/useUserDataSlices';
import { addPlantActivities } from '../../services/plants';
import { paths } from '../../navigation/paths';
import { selectableProps } from '../../utils/keyboard';
import { AnimatedGroup, AnimatedItem, AnimatedSuccess, ReviewHeader, ReviewSection, ReviewStatGrid, ReviewStat, ReviewDateRow } from '../../design-system';
import PlantMultiSelect from '../../components/plants/PlantMultiSelect';
import {
  getAmbientPlants,
  getPlannedDose,
  getStageWeekInfo,
  sortNutrientsByOrder,
} from '../../components/plants/plantsHelpers';
import WizardProgressDots from '../../components/plants/WizardProgressDots';
import WizardFooter from '../../components/plants/WizardFooter';
import WizardShell from '../../components/shared/WizardShell';
import { useNumericKeypad } from '../../hooks/useNumericKeypad';

const COLOR = '#7CB342';
const STEPS = 4;
const NUMPAD_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', ',', '0', 'backspace'];

const formatDate = (date) => {
  if (!date) return null;
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yy = date.getFullYear();
  return `${dd}/${mm}/${yy}`;
};

const formatQty = (value) => {
  const n = Math.round((Number(value) || 0) * 100) / 100;
  return String(n).replace('.', ',');
};

const NuevoAditivo = () => {
  const theme = useTheme();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const userData = useUserDataSlices('plants');

  const plantId = searchParams.get('plantId') || '';
  const scope = searchParams.get('scope') || '';

  const activePlants = useMemo(
    () => (userData?.plants?.active
      ? Object.entries(userData.plants.active).map(([id, p]) => ({ id, ...p }))
      : []),
    [userData?.plants?.active]
  );

  const [step, setStep] = useState(0);
  const [selectedPlantIds, setSelectedPlantIds] = useState(() => {
    if (!plantId) return new Set();
    if (scope === 'ambiente') {
      const ambientPlants = getAmbientPlants(activePlants, plantId, { excludeHarvested: true });
      return new Set(ambientPlants.map((p) => p.id));
    }
    return new Set([plantId]);
  });
  const [selectedAdditiveId, setSelectedAdditiveId] = useState(
    () => searchParams.get('additiveId') || ''
  );
  const [amountStr, setAmountStr] = useState('');
  const [notes, setNotes] = useState('');
  const [fecha, setFecha] = useState(() => new Date());
  const [submitting, setSubmitting] = useState(false);
  const [savedSnapshot, setSavedSnapshot] = useState(null);
  const [snack, setSnack] = useState('');

  const amountTouchedRef = useRef(false);

  const filteredPlants = useMemo(
    () => getAmbientPlants(activePlants, plantId, { excludeHarvested: true }),
    [activePlants, plantId]
  );
  const selectedPlants = activePlants.filter((p) => selectedPlantIds.has(p.id));

  // En la selección de aditivos sólo entran los nutrientes marcados como
  // foliares. Se conserva el orden manual de /nutrientes.
  const additiveLibrary = useMemo(() => {
    const fertilizantes = userData?.plants?.aditives?.fertilizantes;
    if (!fertilizantes) return [];
    return sortNutrientsByOrder(
      Object.entries(fertilizantes)
        .map(([id, nutrient]) => ({ id, ...nutrient }))
        .filter((nutrient) => !!nutrient.foliar)
    );
  }, [userData]);

  const selectedAdditive = additiveLibrary.find((a) => a.id === selectedAdditiveId) || null;
  // La planta de origen manda para calcular la semana del cronograma; si no
  // hay origen, se usa la primera planta seleccionada.
  const primaryPlant = (plantId && selectedPlantIds.has(plantId)
    ? activePlants.find((p) => p.id === plantId)
    : selectedPlants[0]) || null;
  const stageInfo = useMemo(() => getStageWeekInfo(primaryPlant), [primaryPlant]);
  const planDose = useMemo(
    () => getPlannedDose(userData?.plants?.plan, stageInfo?.etapa, stageInfo?.week, selectedAdditiveId),
    [userData, stageInfo, selectedAdditiveId]
  );

  const parsedAmount = amountStr ? parseFloat(amountStr.replace(',', '.')) || 0 : 0;

  const goNext = () => setStep((s) => Math.min(s + 1, STEPS - 1));
  const goBack = () => setStep((s) => Math.max(s - 1, 0));

  const togglePlant = (id) => {
    setSelectedPlantIds((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const { handleKeyPress: pressKey } = useNumericKeypad({
    value: amountStr,
    onChange: setAmountStr,
    active: step === 2,
  });

  const handleKeyPress = (key) => {
    amountTouchedRef.current = true;
    pressKey(key);
  };

  // Si el cronograma ya tiene dosis para la etapa/semana de la planta, se
  // propone como valor inicial. El usuario puede reemplazarla con el numpad.
  useEffect(() => {
    if (step === 2 && !amountTouchedRef.current && planDose > 0) {
      setAmountStr(String(planDose).replace('.', ','));
    }
  }, [step, planDose]);

  useEffect(() => {
    amountTouchedRef.current = false;
    setAmountStr('');
  }, [selectedAdditiveId]);

  // Si el aditivo preseleccionado por URL ya no existe en la biblioteca, se
  // limpia para no dejar un paso válido apuntando a un producto inexistente.
  useEffect(() => {
    if (!selectedAdditiveId || !userData?.plants?.aditives) return;
    if (!additiveLibrary.some((additive) => additive.id === selectedAdditiveId)) {
      setSelectedAdditiveId('');
    }
  }, [additiveLibrary, selectedAdditiveId, userData]);

  const canSubmit = selectedPlantIds.size > 0 && !!selectedAdditive && parsedAmount > 0;

  const handleSubmit = async () => {
    if (!canSubmit) return;
    setSubmitting(true);
    try {
      const date = formatDate(fecha);
      const trimmedNotes = notes.trim();
      await addPlantActivities(Array.from(selectedPlantIds), 'additives', {
        date,
        foliar: true,
        aditives: [{
          id: selectedAdditive.id,
          name: selectedAdditive.name,
          brand: selectedAdditive.brand || '',
          mlPerL: parsedAmount,
        }],
        notes: trimmedNotes || '',
      });
      setSavedSnapshot({
        name: selectedAdditive.name,
        brand: selectedAdditive.brand || '',
        amount: parsedAmount,
        notes: trimmedNotes,
        fecha: date,
        plantCount: selectedPlantIds.size,
      });
    } catch {
      setSnack('Error al guardar');
    }
    setSubmitting(false);
  };

  const handleLoadAnother = () => {
    setStep(0);
    setSelectedPlantIds(new Set());
    setSelectedAdditiveId('');
    setAmountStr('');
    setNotes('');
    setFecha(new Date());
    setSavedSnapshot(null);
  };

  const renderSuccess = () => {
    if (!savedSnapshot) return null;
    const n = savedSnapshot;
    return (
      <AnimatedSuccess color={COLOR} title="¡Aditivo registrado!">
        <Typography variant="body2" color="text.secondary" sx={{ mb: 0.5 }}>
          {n.plantCount > 1 ? `${n.plantCount} plantas` : '1 planta'}
        </Typography>
        <Box sx={{ display: 'flex', gap: 0.5, mb: 1 }}>
          <Chip label="Foliar" size="small" sx={{ fontWeight: 700, bgcolor: alpha(COLOR, 0.14), color: COLOR }} />
          <Chip label={`${formatQty(n.amount)} ml/L`} size="small" sx={{ fontWeight: 600 }} />
        </Box>
        <Typography variant="caption" color="text.disabled" sx={{ mb: 1, display: 'block' }}>
          {n.name}{n.brand ? ` · ${n.brand}` : ''}
        </Typography>
        {n.notes && (
          <Typography variant="caption" color="text.disabled" sx={{ mb: 3, maxWidth: 280, display: 'block' }}>
            "{n.notes}"
          </Typography>
        )}
        <Button fullWidth variant="contained" size="large" onClick={handleLoadAnother}
          sx={{ maxWidth: 320, bgcolor: COLOR, color: 'white', borderRadius: 999, py: 1.5, fontWeight: 600, textTransform: 'none', '&:hover': { bgcolor: '#689f38' }, mt: n.notes ? 0 : 3 }}>
          Cargar otro
        </Button>
        <Button onClick={() => navigate(-1)} sx={{ mt: 1, textTransform: 'none', color: 'text.secondary' }}>Volver</Button>
      </AnimatedSuccess>
    );
  };

  const renderSelector = () => {
    if (additiveLibrary.length === 0) {
      return (
        <Box sx={{ textAlign: 'center', py: 4 }}>
          <SpaIcon sx={{ fontSize: 44, color: 'text.disabled', mb: 1 }} />
          <Typography variant="body2" color="text.secondary" sx={{ mb: 0.5 }}>
            No hay nutrientes foliares en la biblioteca.
          </Typography>
          <Typography variant="caption" color="text.disabled" sx={{ display: 'block', mb: 2 }}>
            Marcá un nutriente como Foliar al crearlo.
          </Typography>
          <Button variant="outlined" onClick={() => navigate(paths.nutrients)}
            sx={{ borderRadius: 999, textTransform: 'none', fontWeight: 600 }}>
            Ir a Nutrientes
          </Button>
        </Box>
      );
    }

    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        {additiveLibrary.map((additive) => {
          const isSelected = selectedAdditiveId === additive.id;
          return (
            <Card
              key={additive.id}
              variant="outlined"
              {...selectableProps({
                role: 'radio',
                selected: isSelected,
                onActivate: () => setSelectedAdditiveId(additive.id),
                label: additive.name,
              })}
              sx={{
                display: 'flex',
                alignItems: 'center',
                gap: 1.5,
                px: 2,
                py: 1.5,
                borderRadius: 2,
                cursor: 'pointer',
                borderColor: isSelected ? COLOR : theme.palette.divider,
                borderWidth: isSelected ? 2 : 1,
                bgcolor: isSelected ? alpha(COLOR, 0.04) : 'transparent',
                transition: '0.12s',
                '&:hover': { borderColor: alpha(COLOR, 0.5) },
              }}
            >
              <Checkbox checked={isSelected} inputProps={{ tabIndex: -1, 'aria-hidden': true }} sx={{ color: isSelected ? COLOR : 'text.disabled' }} />
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography variant="body2" sx={{ fontWeight: isSelected ? 700 : 500 }} noWrap>
                  {additive.name}
                </Typography>
                <Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block' }}>
                  {[additive.brand, 'Foliar'].filter(Boolean).join(' · ')}
                </Typography>
              </Box>
            </Card>
          );
        })}
      </Box>
    );
  };

  return (
    <LocalizationProvider dateAdapter={AdapterDateFns} adapterLocale={es}>
      <WizardShell
        busy={submitting}
        bare
        onBack={!savedSnapshot && step > 0 ? goBack : undefined}
        onClose={() => navigate(-1)}
        onEnter={savedSnapshot ? undefined : () => {
          if (step === STEPS - 1) {
            handleSubmit();
            return;
          }
          if (step === 0 && !selectedPlantIds.size) return;
          if (step === 1 && !selectedAdditiveId) return;
          if (step === 2 && parsedAmount <= 0) return;
          goNext();
        }}
      >
        {savedSnapshot ? (
          renderSuccess()
        ) : (
          <>
            <Box sx={{ display: 'flex', alignItems: 'center', px: 2, py: 1.5, borderBottom: `1px solid ${theme.palette.divider}` }}>
              {step > 0 ? <IconButton onClick={goBack} size="small"><ArrowBackIcon /></IconButton> : <Box sx={{ width: 36 }} />}
              <Typography variant="body2" sx={{ fontWeight: 600, flex: 1, textAlign: 'center' }}>Aditivo</Typography>
              <IconButton onClick={() => navigate(-1)} size="small" sx={{ color: 'text.secondary' }}><CloseIcon /></IconButton>
            </Box>

            <WizardProgressDots total={STEPS} current={step} color={COLOR} />

            <Box sx={{ flex: 1, overflow: 'auto' }}>
              {step === 0 && (
                <AnimatedGroup sx={{ px: 3, pb: 3 }}>
                  <AnimatedItem>
                    <Typography variant="caption" sx={{ fontWeight: 700, letterSpacing: 1, color: 'text.secondary', mb: 1, display: 'block' }}>
                      SELECCIONÁ LAS PLANTAS
                    </Typography>
                  </AnimatedItem>
                  <AnimatedItem>
                    <PlantMultiSelect plants={filteredPlants} selectedIds={selectedPlantIds} onToggle={togglePlant} color={COLOR} />
                  </AnimatedItem>
                </AnimatedGroup>
              )}

              {step === 1 && (
                <AnimatedGroup sx={{ px: 3, pb: 3 }}>
                  <AnimatedItem>
                    <Typography variant="caption" sx={{ fontWeight: 700, letterSpacing: 1, color: 'text.secondary', mb: 1, display: 'block' }}>
                      ADITIVOS FOLIARES
                    </Typography>
                  </AnimatedItem>
                  <AnimatedItem>{renderSelector()}</AnimatedItem>
                </AnimatedGroup>
              )}

              {step === 2 && (
                <AnimatedGroup sx={{ display: 'flex', flexDirection: 'column', gap: 2, flex: 1, height: '100%' }}>
                  <AnimatedItem sx={{ flex: 1, display: 'flex' }}>
                    <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', px: 3 }}>
                      <Chip
                        label={selectedAdditive?.name || 'Aditivo'}
                        size="small"
                        sx={{ mb: 1, fontWeight: 700, bgcolor: alpha(COLOR, 0.12), color: COLOR }}
                      />
                      <Typography variant="caption" sx={{ fontWeight: 700, letterSpacing: 1.5, color: 'text.secondary' }}>
                        DOSIS
                      </Typography>
                      <Typography variant="h2" sx={{ fontWeight: 800, color: COLOR, mt: 1 }}>
                        {amountStr || '0'}
                      </Typography>
                      <Typography variant="body2" color="text.secondary">Ml/L</Typography>
                      {planDose > 0 && (
                        <Typography variant="caption" color="text.disabled" sx={{ mt: 1 }}>
                          Dosis del cronograma: {formatQty(planDose)} ml/L
                        </Typography>
                      )}
                    </Box>
                  </AnimatedItem>

                  <AnimatedItem>
                    <Box sx={{ px: 3, pb: 2 }}>
                      <Grid container spacing={1}>
                        {NUMPAD_KEYS.map((k) => (
                          <Grid item xs={4} key={k}>
                            <Button fullWidth
                              onClick={() => handleKeyPress(k)}
                              sx={{ py: 2, fontSize: '1.5rem', color: 'text.primary', fontWeight: 500, '&:hover': { bgcolor: alpha(theme.palette.action.hover, 0.4) } }}>
                              {k === 'backspace' ? <BackspaceIcon /> : k}
                            </Button>
                          </Grid>
                        ))}
                      </Grid>
                    </Box>
                  </AnimatedItem>
                </AnimatedGroup>
              )}

              {step === 3 && (
                <AnimatedGroup sx={{ px: 3, pb: 3, display: 'flex', flexDirection: 'column', gap: 2.5 }}>
                  <AnimatedItem>
                    <ReviewHeader />
                  </AnimatedItem>

                  <AnimatedItem>
                    <ReviewSection label={`PLANTAS · ${selectedPlants.length}`}>
                      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75 }}>
                        {selectedPlants.map((p) => (
                          <Chip
                            key={p.id}
                            label={p.name}
                            size="small"
                            sx={{ bgcolor: alpha(COLOR, 0.1), color: COLOR, fontWeight: 600 }}
                          />
                        ))}
                      </Box>
                    </ReviewSection>
                  </AnimatedItem>

                  <AnimatedItem>
                    <ReviewSection label="FECHA">
                      <ReviewDateRow>
                        <DatePicker
                          value={fecha}
                          onChange={(date) => date && setFecha(date)}
                          slotProps={{
                            textField: {
                              size: 'small',
                              sx: { '& .MuiOutlinedInput-root': { borderRadius: 2 } },
                            },
                          }}
                        />
                      </ReviewDateRow>
                    </ReviewSection>
                  </AnimatedItem>

                  <AnimatedItem>
                    <ReviewSection label="APLICACIÓN">
                      <ReviewStatGrid>
                        <ReviewStat label="Aditivo" value={selectedAdditive?.name || '—'} color={COLOR} valueSx={{ fontSize: '1.1rem' }} />
                        <ReviewStat label="Dosis" value={formatQty(parsedAmount)} sub="ml/L" color={COLOR} />
                        <ReviewStat label="Tipo" value="Foliar" color={COLOR} />
                        <ReviewStat label="Plantas" value={selectedPlants.length} color={COLOR} />
                      </ReviewStatGrid>
                    </ReviewSection>
                  </AnimatedItem>

                  <AnimatedItem>
                    <Typography variant="caption" sx={{ fontWeight: 700, letterSpacing: 1, color: 'text.secondary', display: 'block', mb: 1 }}>
                      NOTA (OPCIONAL)
                    </Typography>
                    <TextField
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      fullWidth
                      multiline
                      minRows={1}
                      maxRows={4}
                      size="small"
                      placeholder="Ej: Aplicación foliar de la semana 3..."
                      inputProps={{ 'aria-label': 'Nota' }}
                      sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
                    />
                  </AnimatedItem>
                </AnimatedGroup>
              )}
            </Box>

            {step < STEPS - 1 ? (
              <WizardFooter
                label="Siguiente →"
                disabled={
                  step === 0 ? !selectedPlantIds.size
                    : step === 1 ? !selectedAdditiveId
                      : parsedAmount <= 0
                }
                onClick={goNext}
                color={COLOR}
              />
            ) : (
              <WizardFooter
                label="Guardar aditivo"
                disabled={!canSubmit}
                onClick={handleSubmit}
                loading={submitting}
                color={COLOR}
              />
            )}

            <Snackbar open={!!snack} autoHideDuration={3000} onClose={() => setSnack('')} anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}>
              <Alert severity="error" variant="filled" onClose={() => setSnack('')} sx={{ borderRadius: 2 }}>{snack}</Alert>
            </Snackbar>
          </>
        )}
      </WizardShell>
    </LocalizationProvider>
  );
};

export default NuevoAditivo;
