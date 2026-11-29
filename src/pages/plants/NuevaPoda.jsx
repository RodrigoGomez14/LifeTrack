import React, { useState, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Box, Typography, IconButton, TextField, Card,
  Chip, Checkbox, Snackbar, Alert, Button,
} from '@mui/material';
import { useTheme, alpha } from '@mui/material/styles';
import CloseIcon from '@mui/icons-material/Close';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import { AdapterDateFns } from '@mui/x-date-pickers/AdapterDateFns';
import { LocalizationProvider, DatePicker } from '@mui/x-date-pickers';
import { es } from 'date-fns/locale';
import { useUserDataSlices } from '../../hooks/useUserDataSlices';
import { addPlantActivities } from '../../services/plants';
import { selectableProps } from '../../utils/keyboard';
import PlantMultiSelect from '../../components/plants/PlantMultiSelect';
import { getAmbientPlants } from '../../components/plants/plantsHelpers';
import WizardProgressDots from '../../components/plants/WizardProgressDots';
import WizardFooter from '../../components/plants/WizardFooter';
import WizardShell from '../../components/shared/WizardShell';
import { AnimatedGroup, AnimatedItem, AnimatedSuccess, ReviewHeader, ReviewSection, ReviewStat, ReviewDateRow } from '../../design-system';

const COLOR = '#4CAF50';
const STEPS = 4;

const formatDate = (date) => {
  if (!date) return null;
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yy = date.getFullYear();
  return `${dd}/${mm}/${yy}`;
};

const PRUNING_TYPES = [
  { value: 'Apical', label: 'Poda Apical' },
  { value: 'FIM', label: 'Técnica FIM' },
  { value: 'Bajos', label: 'Poda de Bajos' },
  { value: 'Hojas', label: 'Defoliación' },
  { value: 'LST', label: 'LST' },
];

const NuevaPoda = () => {
  const theme = useTheme();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const userData = useUserDataSlices('plants');

  const plantId = searchParams.get('plantId') || '';

  const [step, setStep] = useState(0);
  const [selectedPlantIds, setSelectedPlantIds] = useState(new Set(plantId ? [plantId] : []));
  const [pruningType, setPruningType] = useState('');
  const [notes, setNotes] = useState('');
  // La fecha arranca en hoy aunque el wizard se abra desde un día histórico.
  // Sólo se puede cambiar en el paso de revisión.
  const [fecha, setFecha] = useState(() => new Date());
  const [submitting, setSubmitting] = useState(false);
  const [savedSnapshot, setSavedSnapshot] = useState(null);
  const [snack, setSnack] = useState('');

  const accentColor = COLOR;

  const activePlants = useMemo(
    () => (userData?.plants?.active
      ? Object.entries(userData.plants.active).map(([id, p]) => ({ id, ...p }))
      : []),
    [userData?.plants?.active]
  );

  const filteredPlants = useMemo(() => getAmbientPlants(activePlants, plantId), [activePlants, plantId]);
  const selectedPlants = activePlants.filter((p) => selectedPlantIds.has(p.id));

  const goNext = () => setStep((s) => Math.min(s + 1, STEPS - 1));
  const goBack = () => setStep((s) => Math.max(s - 1, 0));

  const togglePlant = (id) => {
    setSelectedPlantIds((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const handleSubmit = async () => {
    if (!selectedPlantIds.size || !pruningType) return;
    setSubmitting(true);
    try {
      const data = {
        date: formatDate(fecha),
        type: pruningType,
        notes: notes.trim() || null,
      };
      await addPlantActivities(Array.from(selectedPlantIds), 'prunings', data);
      setSavedSnapshot({ pruningType, notes, fecha: formatDate(fecha), accentColor, plantCount: selectedPlantIds.size });
    } catch {
      setSnack('Error al guardar');
    }
    setSubmitting(false);
  };

  const handleLoadAnother = () => {
    setStep(0);
    setSelectedPlantIds(new Set());
    setPruningType('');
    setNotes('');
    setFecha(new Date());
    setSavedSnapshot(null);
  };

  const renderSuccess = () => {
    if (!savedSnapshot) return null;
    const n = savedSnapshot;
    const typeLabel = PRUNING_TYPES.find((t) => t.value === n.pruningType)?.label || n.pruningType;
    return (
      <AnimatedSuccess color={n.accentColor} title="¡Poda registrada!">
        <Typography variant="body2" color="text.secondary" sx={{ mb: 0.5 }}>
          {n.plantCount > 1 ? `${n.plantCount} plantas` : '1 planta'}
        </Typography>
        <Chip label={typeLabel} sx={{ fontWeight: 600, mb: 2, bgcolor: alpha(n.accentColor, 0.1), color: n.accentColor }} />
        {n.notes && <Typography variant="caption" color="text.disabled" sx={{ mb: 3, maxWidth: 280, display: 'block' }}>"{n.notes}"</Typography>}
        <Button fullWidth variant="contained" size="large" onClick={handleLoadAnother}
          sx={{ maxWidth: 320, bgcolor: n.accentColor, color: 'white', borderRadius: 999, py: 1.5, fontWeight: 600, textTransform: 'none', '&:hover': { bgcolor: `${n.accentColor}DD` }, mt: n.notes ? 0 : 3 }}>
          Cargar otra
        </Button>
        <Button onClick={() => navigate(-1)} sx={{ mt: 1, textTransform: 'none', color: 'text.secondary' }}>Volver</Button>
      </AnimatedSuccess>
    );
  };

  return (
    <LocalizationProvider dateAdapter={AdapterDateFns} adapterLocale={es}>
    <WizardShell busy={submitting} bare onBack={!savedSnapshot && step > 0 ? goBack : undefined} onClose={() => navigate(-1)} onEnter={savedSnapshot ? undefined : () => {
      if (step < STEPS - 1) {
        if (step === 0 && !selectedPlantIds.size) return;
        if (step === 1 && !pruningType) return;
        goNext();
      } else if (selectedPlantIds.size && pruningType) handleSubmit();
    }}>
      {savedSnapshot ? (
        renderSuccess()
      ) : (
        <>
          <Box sx={{ display: 'flex', alignItems: 'center', px: 2, py: 1.5, borderBottom: `1px solid ${theme.palette.divider}` }}>
            {step > 0 ? <IconButton onClick={goBack} size="small"><ArrowBackIcon /></IconButton> : <Box sx={{ width: 36 }} />}
            <Typography variant="body2" sx={{ fontWeight: 600, flex: 1, textAlign: 'center' }}>Poda</Typography>
            <IconButton onClick={() => navigate(-1)} size="small" sx={{ color: 'text.secondary' }}><CloseIcon /></IconButton>
          </Box>

          <WizardProgressDots total={STEPS} current={step} color={accentColor} />

          <Box sx={{ flex: 1, overflow: 'auto', px: 3, pb: 3 }}>
            {step === 0 && (
              <AnimatedGroup>
                <AnimatedItem>
                  <Typography variant="caption" sx={{ fontWeight: 700, letterSpacing: 1, color: 'text.secondary', mb: 1, display: 'block' }}>
                    SELECCIONÁ LAS PLANTAS
                  </Typography>
                </AnimatedItem>
                <AnimatedItem>
                  <PlantMultiSelect plants={filteredPlants} selectedIds={selectedPlantIds} onToggle={togglePlant} color={accentColor} />
                </AnimatedItem>
              </AnimatedGroup>
            )}

            {step === 1 && (
              <AnimatedGroup>
                <AnimatedItem>
                  <Typography variant="caption" sx={{ fontWeight: 700, letterSpacing: 1, color: 'text.secondary', mb: 1.5, display: 'block' }}>
                    TIPO DE PODA
                  </Typography>
                </AnimatedItem>
                <AnimatedItem>
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                    {PRUNING_TYPES.map((opt) => {
                      const isSel = pruningType === opt.value;
                      return (
                        <Card
                          key={opt.value}
                          variant="outlined"
                          {...selectableProps({
                            role: 'radio',
                            selected: isSel,
                            onActivate: () => setPruningType(opt.value),
                            label: opt.label,
                          })}
                          sx={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 1.5,
                            px: 2,
                            py: 1.5,
                            borderRadius: 2,
                            cursor: 'pointer',
                            borderColor: isSel ? accentColor : theme.palette.divider,
                            borderWidth: isSel ? 2 : 1,
                            bgcolor: isSel ? alpha(accentColor, 0.04) : 'transparent',
                            transition: '0.12s',
                            '&:hover': { borderColor: alpha(accentColor, 0.5) },
                          }}
                        >
                          <Checkbox checked={isSel} inputProps={{ tabIndex: -1, 'aria-hidden': true }} sx={{ color: isSel ? accentColor : 'text.disabled' }} />
                          <Typography variant="body2" sx={{ fontWeight: isSel ? 700 : 500 }}>
                            {opt.label}
                          </Typography>
                        </Card>
                      );
                    })}
                  </Box>
                </AnimatedItem>
              </AnimatedGroup>
            )}

            {step === 2 && (
              <AnimatedGroup>
                <AnimatedItem>
                  <Typography variant="caption" sx={{ fontWeight: 700, letterSpacing: 1, color: 'text.secondary', mb: 1.5, display: 'block' }}>
                    NOTA
                  </Typography>
                </AnimatedItem>
                <AnimatedItem>
                  <Card variant="outlined" sx={{ p: 2.5, borderRadius: 3 }}>
                    <TextField
                      label="Nota (opcional)"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      fullWidth
                      multiline
                      rows={4}
                      placeholder="Ej: Poda apical para estimular ramas laterales..."
                      sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
                    />
                  </Card>
                </AnimatedItem>
              </AnimatedGroup>
            )}

            {step === 3 && (
              <AnimatedGroup sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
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
                          sx={{
                            bgcolor: alpha(accentColor, 0.1),
                            color: accentColor,
                            fontWeight: 600,
                          }}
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
                  <ReviewSection label="TIPO DE PODA">
                    <ReviewStat
                      label="Poda"
                      value={PRUNING_TYPES.find((t) => t.value === pruningType)?.label || '—'}
                      color={accentColor}
                    />
                  </ReviewSection>
                </AnimatedItem>

                {notes && (
                  <AnimatedItem>
                    <ReviewSection label="NOTA">
                      <Box sx={{ px: 2, py: 1.5, borderRadius: 2, border: `1px solid ${theme.palette.divider}` }}>
                        <Typography variant="body2">{notes}</Typography>
                      </Box>
                    </ReviewSection>
                  </AnimatedItem>
                )}
              </AnimatedGroup>
            )}
          </Box>

          {step < STEPS - 1 ? (
            <WizardFooter
              label="Siguiente →"
              disabled={step === 0 ? !selectedPlantIds.size : step === 1 ? !pruningType : false}
              onClick={goNext}
              color={accentColor}
            />
          ) : (
            <WizardFooter
              label="Guardar Poda"
              disabled={!selectedPlantIds.size || !pruningType}
              onClick={handleSubmit}
              loading={submitting}
              color={accentColor}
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

export default NuevaPoda;
