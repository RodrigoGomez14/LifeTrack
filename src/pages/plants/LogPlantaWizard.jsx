import React, { useState, useMemo, useRef, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Box, Typography, IconButton, Button, TextField,
  Chip, Snackbar, Alert, alpha,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import CloseIcon from '@mui/icons-material/Close';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import BackspaceIcon from '@mui/icons-material/BackspaceOutlined';
import SpaIcon from '@mui/icons-material/Spa';
import GrassIcon from '@mui/icons-material/Grass';
import LocalFloristIcon from '@mui/icons-material/LocalFlorist';
import ParkIcon from '@mui/icons-material/Park';
import ForestIcon from '@mui/icons-material/Forest';
import WavesIcon from '@mui/icons-material/Waves';
import { AdapterDateFns } from '@mui/x-date-pickers/AdapterDateFns';
import { LocalizationProvider, DatePicker } from '@mui/x-date-pickers';
import { es } from 'date-fns/locale';
import { useUserDataSlices } from '../../hooks/useUserDataSlices';
import { savePlantLogs } from '../../services/plants';
import { AnimatedGroup, AnimatedItem, AnimatedSuccess, ReviewHeader, ReviewSection, ReviewStatGrid, ReviewStat } from '../../design-system';
import { getDate } from '../../utils';
import { formatMeasurementDigits, measurementToNumber } from '../../utils/measurements';
import PlantMultiSelect from '../../components/plants/PlantMultiSelect';
import {
  getAmbientPlants,
  getInitialPlantSelection,
  getNextPlantInGroup,
  getRdwcGroups,
  groupPlantsByAmbiente,
} from '../../components/plants/plantsHelpers';
import WizardProgressDots from '../../components/plants/WizardProgressDots';
import WizardShell from '../../components/shared/WizardShell';
import { useNumericKeypad } from '../../hooks/useNumericKeypad';

const STAGE_ICONS = {
  Germinacion: SpaIcon, Vegetativo: GrassIcon, Floracion: LocalFloristIcon,
  'Lavado de Raices': WavesIcon,
  Secado: ParkIcon, Curado: ForestIcon,
};
const STAGE_COLORS = {
  Germinacion: '#8e24aa', Vegetativo: '#43a047', Floracion: '#e53935',
  'Lavado de Raices': '#00acc1',
  Secado: '#fb8c00', Curado: '#546e7a',
};

const STEPS = [
  { key: 'ph', label: 'pH', unit: '', hint: 'Medí el pH de la solución' },
  { key: 'phReg', label: 'pH regulado', unit: '', hint: 'Por defecto es igual al pH medido; cambialo si lo regulaste' },
  { key: 'ec', label: 'EC', unit: 'mS/cm', hint: 'Medí la conductividad eléctrica' },
  { key: 'waterTemp', label: 'Temp. agua', unit: '°C', hint: 'Medí la temperatura del agua' },
];

// Mismos colores que usa el detalle de la planta para cada medición, así el
// paso de revisión se ve igual que el log una vez guardado.
const METRIC_COLORS = {
  ph: '#4CAF50',
  phReg: '#4CAF50',
  ec: '#2196F3',
  waterTemp: '#E91E63',
};

// Numpad sin coma: en las mediciones la coma decimal se ubica sola a partir de
// los dígitos ingresados (ver utils/measurements). El hueco conserva la grilla
// de 3 columnas con el 0 centrado.
const NUMPAD_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', null, '0', 'backspace'];

// "DD/MM/YYYY" → Date para el DatePicker.
const displayDateToDate = (value) => {
  const [d, m, y] = (value || '').split('/');
  return new Date(Number(y), Number(m) - 1, Number(d));
};

// Encabezado compacto de ambiente para los sub-listados del paso 1.
const AmbienteLabel = ({ number, rdwc }) => {
  const theme = useTheme();
  return (
    <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 0.75, mb: 0.75, px: 0.5 }}>
      <Typography
        sx={{
          fontSize: number == null ? '0.8rem' : '0.62rem',
          fontWeight: 700,
          letterSpacing: number == null ? 0 : 1.2,
          textTransform: 'uppercase',
          color: 'text.secondary',
        }}
      >
        {number == null ? 'Sin ambiente' : 'Ambiente'}
      </Typography>
      {number != null && (
        <Typography sx={{ fontSize: '1.05rem', fontWeight: 800, lineHeight: 1, color: theme.palette.primary.main }}>
          {number}
        </Typography>
      )}
      {rdwc && (
        <Chip
          label="RDWC"
          size="small"
          sx={{
            height: 15,
            fontSize: '0.52rem',
            fontWeight: 700,
            alignSelf: 'center',
            bgcolor: alpha(theme.palette.primary.main, 0.12),
            color: theme.palette.primary.main,
          }}
        />
      )}
    </Box>
  );
};

const LogPlantaWizard = () => {
  const theme = useTheme();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const userData = useUserDataSlices('plants');

  const plantId = searchParams.get('plantId') || '';
  // La fecha del log arranca siempre en hoy, sin importar desde qué día se
  // abrió el wizard. La única forma de cambiarla es el selector del paso de
  // revisión (`customDate`).
  const logDate = getDate();

  const activePlants = useMemo(
    () => (userData?.plants?.active
      ? Object.entries(userData.plants.active).map(([id, p]) => ({ id, ...p }))
      : []),
    [userData]
  );
  const ambientes = useMemo(() => userData?.plants?.ambientes || {}, [userData]);

  const [step, setStep] = useState(0);
  const [values, setValues] = useState({ ph: '', phReg: '', ec: '', waterTemp: '' });
  const [selectedPlantIds, setSelectedPlantIds] = useState(() =>
    getInitialPlantSelection(activePlants, ambientes, plantId)
  );
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [savedSnapshot, setSavedSnapshot] = useState(null);
  const [snack, setSnack] = useState('');
  const [customDate, setCustomDate] = useState(null);
  // Marca que se entró a una medición desde una card del paso de revisión.
  // En ese caso el primer Enter (o "Siguiente") vuelve directo a revisar en
  // vez de recorrer las mediciones restantes.
  const [editingFromReview, setEditingFromReview] = useState(false);

  const submittingRef = useRef(false);

  // El listado se acota al ambiente de la planta de origen (?id=) o, si se
  // entró sin id, al ambiente de la primera planta seleccionada. Se filtra por
  // `ambienteId` y no por nombre: puede haber plantas homónimas en ambientes
  // distintos. Sin selección se muestran todas.
  const scopePlantId = useMemo(() => {
    if (plantId) return plantId;
    if (selectedPlantIds.size === 0) return null;
    return [...selectedPlantIds][0];
  }, [plantId, selectedPlantIds]);

  const scopedPlants = useMemo(
    () => [...getAmbientPlants(activePlants, scopePlantId, { excludeHarvested: true })]
      // El log avanza siempre en orden numérico ascendente (1, 2, 3...),
      // independiente del orden físico configurado para el wizard de fotos.
      .sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''), undefined, { numeric: true })),
    [activePlants, scopePlantId]
  );

  // Grupos RDWC dentro de las plantas visibles. PlantMultiSelect los usa para
  // seleccionar/deseleccionar todo el ambiente de una sola vez.
  const rdwcGroups = useMemo(() => getRdwcGroups(scopedPlants, ambientes), [scopedPlants, ambientes]);

  // Un log está completo con las mediciones base del día. A partir de este
  // flujo el pH regulado se carga en el mismo registro, así que no hay una
  // segunda pasada: si el log del día ya existe, la planta queda bloqueada.
  const { groupB, groupC } = useMemo(() => {
    const b = [];
    const c = [];
    scopedPlants.forEach((p) => {
      const logs = p.logs ? Object.values(p.logs) : [];
      const completeLog = logs.find((e) =>
        e.date === logDate && e.ph !== undefined && e.ec !== undefined && e.ppm !== undefined
      );
      if (completeLog) c.push(p);
      else b.push(p);
    });
    return { groupB: b, groupC: c };
  }, [scopedPlants, logDate]);

  // Estado del log de cada planta visible, para repartirlas después dentro de
  // cada ambiente sin recalcular la clasificación.
  const logStatusById = useMemo(() => {
    const status = new Map();
    groupB.forEach((p) => status.set(p.id, 'sinLog'));
    groupC.forEach((p) => status.set(p.id, 'completas'));
    return status;
  }, [groupB, groupC]);

  // Secciones por ambiente para el listado del paso 1. Cada grupo de estado
  // (sin log, completas) las usa para mostrar sus plantas separadas por
  // ambiente, en orden 1, 2, 3... y "Sin ambiente" al final. Dentro de cada
  // sección se conserva el orden original de las plantas.
  const ambienteSections = useMemo(
    () =>
      groupPlantsByAmbiente(scopedPlants, ambientes).map((section) => ({
        ...section,
        sinLog: section.plants.filter((p) => logStatusById.get(p.id) === 'sinLog'),
        completas: section.plants.filter((p) => logStatusById.get(p.id) === 'completas'),
      })),
    [scopedPlants, ambientes, logStatusById]
  );

  // Las plantas con el log del día ya cargado no se pueden seleccionar. Si la
  // selección inicial (el bloque RDWC completo) las incluía, se sacan.
  useEffect(() => {
    if (groupC.length === 0 || selectedPlantIds.size === 0) return;
    const cIds = new Set(groupC.map((p) => p.id));
    setSelectedPlantIds((prev) => {
      const next = new Set([...prev].filter((id) => !cIds.has(id)));
      return next.size === prev.size ? prev : next;
    });
  }, [groupC, selectedPlantIds]);

  // Plantas + una pantalla por medición (pH, pH regulado, EC, temp.) +
  // revisión final. El flujo es único: no hay un modo aparte para regular pH.
  const TOTAL_STEPS = STEPS.length + 2;

  const isPlantStep = step === 0;
  const isLastStep = step === TOTAL_STEPS - 1;
  const currentStep = !isPlantStep && !isLastStep ? STEPS[step - 1] : null;

  const selectedPlants = activePlants.filter((p) => selectedPlantIds.has(p.id));

  const togglePlant = (id) => {
    setSelectedPlantIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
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

  const activeField = currentStep?.key;

  // El pH regulado vacío significa "igual al pH medido": así el paso se puede
  // pasar con Enter y solo se guarda `phReg` cuando hubo una regulación real.
  const phRegValue = values.phReg || values.ph;
  const phNumber = values.ph ? measurementToNumber(values.ph) : null;
  const phRegNumber = values.phReg ? measurementToNumber(values.phReg) : null;
  const hasRegulation = phRegNumber !== null && phRegNumber !== phNumber;
  const activeFieldValue = activeField === 'phReg'
    // En la edición puntual desde revisar el campo debe verse vacío, sin el
    // fallback al pH medido que se usa al recorrer el flujo normal.
    ? (editingFromReview ? (values.phReg || '') : phRegValue)
    : (activeField ? (values[activeField] || '') : '');

  const goNext = () => {
    setEditingFromReview(false);
    setStep((s) => Math.min(s + 1, TOTAL_STEPS - 1));
  };
  const goBack = () => {
    // Al retroceder manualmente se abandona la edición puntual: el flujo
    // vuelve a avanzar paso a paso.
    setEditingFromReview(false);
    setStep((s) => Math.max(s - 1, 0));
  };
  const goToReview = () => {
    setEditingFromReview(false);
    setStep(TOTAL_STEPS - 1);
  };

  // Click en una card de medición del paso de revisión: se salta al paso de
  // ese dato para editarlo. El campo arranca vacío (el numpad también) para
  // que el primer dígito reemplace el valor anterior, y el próximo Enter
  // vuelve directo a revisar.
  const handleEditMetric = (key) => {
    const index = STEPS.findIndex((s) => s.key === key);
    if (index < 0) return;
    setValues((v) => ({ ...v, [key]: '' }));
    setEditingFromReview(true);
    setStep(index + 1);
  };

  // Avance desde un paso de medición: si se llegó editando desde revisión,
  // vuelve a revisar; si no, sigue el orden normal de las mediciones.
  const goNextMeasurement = () => {
    if (editingFromReview) {
      goToReview();
      return;
    }
    goNext();
  };

  const { handleKeyPress } = useNumericKeypad({
    // El teclado usa el valor propio del campo: en pH regulado arranca vacío
    // aunque se muestre el pH por defecto, así el primer dígito lo reemplaza.
    value: activeField ? (values[activeField] || '') : '',
    onChange: (val) => {
      if (activeField) setValues((v) => ({ ...v, [activeField]: val }));
    },
    active: !!activeField,
    // El usuario sólo tipea dígitos: el formato ubica la coma según la
    // medición (pH/pH regulado/EC 1 entera + 2 decimales, temp. 2 enteras +
    // decimales).
    mask: activeField ? (digits) => formatMeasurementDigits(digits, activeField) : null,
  });

  const allFieldsFilled = STEPS.every((s) => (
    s.key === 'phReg' ? phRegValue !== '' : values[s.key] !== ''
  ));
  const hasPlants = selectedPlantIds.size > 0;

  const handleSubmitFull = async () => {
    if (!hasPlants || !allFieldsFilled || submittingRef.current) return;
    setSubmitting(true);
    submittingRef.current = true;
    const plantIds = [...selectedPlantIds];
    const snapshot = {
      values: { ...values, phReg: hasRegulation ? values.phReg : '' },
      notes,
      plantCount: plantIds.length,
      // Se guardan los ids del lote: al actualizarse los datos, estas plantas
      // pasan a "completas" y se sacan de la selección. "Cargar otro" necesita
      // saber cuáles se acaban de cargar para elegir la siguiente.
      plantIds,
    };
    setSavedSnapshot(snapshot);
    try {
      // PPM no se pide en el wizard: se deriva de la EC (x = EC × 500) y se
      // sigue guardando para las KPI y los datos históricos.
      const ecNumber = measurementToNumber(values.ec);
      const data = {
        date: customDate || logDate,
        ...(values.ph ? { ph: phNumber } : {}),
        ...(hasRegulation ? { phReg: phRegNumber } : {}),
        ...(ecNumber !== null ? { ec: ecNumber, ppm: Math.round(ecNumber * 500) } : {}),
        ...(values.waterTemp ? { waterTemp: measurementToNumber(values.waterTemp) } : {}),
        notes: notes.trim() || '',
      };
      const entries = plantIds.map((id) => {
        // Un solo log por planta y fecha: si ya existe uno completo (por
        // ejemplo, al cambiar la fecha en el paso de revisión) se actualiza
        // en vez de duplicarlo.
        const plant = activePlants.find((p) => p.id === id);
        const existing = plant?.logs
          ? Object.entries(plant.logs).find(([, e]) =>
              e.date === data.date && e.ph !== undefined && e.ec !== undefined && e.ppm !== undefined
            )
          : null;

        return existing
          ? { plantId: id, logKey: existing[0], data, existing: existing[1] }
          : { plantId: id, data };
      });

      await savePlantLogs(entries);
    } catch (err) {
      setSavedSnapshot(null);
      setSnack('Error al guardar');
    }
    submittingRef.current = false;
    setSubmitting(false);
  };

  const handleLoadAnother = () => {
    // Continúa con la planta siguiente del mismo grupo, en orden numérico
    // ascendente. Las que ya tienen el log del día (incluidas las que se
    // acaban de guardar) quedan excluidas; si no hay siguiente, arranca sin
    // selección para que el paso 1 muestre el panorama completo.
    const completedIds = savedSnapshot?.plantIds?.length
      ? savedSnapshot.plantIds
      : [...selectedPlantIds];
    const excludedIds = new Set([
      ...groupC.map((p) => p.id),
      ...completedIds,
    ]);
    const nextPlant = getNextPlantInGroup(scopedPlants, completedIds, excludedIds);
    setSelectedPlantIds(nextPlant ? new Set([nextPlant.id]) : new Set());
    setStep(0);
    setEditingFromReview(false);
    setValues({ ph: '', phReg: '', ec: '', waterTemp: '' });
    setNotes('');
    setSavedSnapshot(null);
    // La fecha vuelve a hoy: el cambio del paso de revisión es sólo para el
    // registro que se está por guardar.
    setCustomDate(null);
  };

  const formatDisplay = (raw) => {
    if (!raw) return '';
    if (raw === '0') return '0';
    const parts = raw.split(',');
    const int = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return parts[1] !== undefined ? `${int},${parts[1]}` : int;
  };

  const disabledIds = useMemo(() => new Set(groupC.map((p) => p.id)), [groupC]);

  return (
    <LocalizationProvider dateAdapter={AdapterDateFns} adapterLocale={es}>
    <WizardShell busy={submitting}
      bare
      onBack={!savedSnapshot && step > 0 ? goBack : undefined}
      onClose={() => navigate(-1)}
      onEnter={() => {
        // En la pantalla de éxito, Enter equivale a "Cargar otro" (y evita
        // reenviar el log que ya se guardó).
        if (savedSnapshot) {
          handleLoadAnother();
          return;
        }
        if (isPlantStep) {
          if (hasPlants) goNext();
          return;
        }
        if (isLastStep) {
          handleSubmitFull();
          return;
        }
        if (editingFromReview) {
          goToReview();
          return;
        }
        if (activeField && activeFieldValue) goNext();
      }}
    >
      {savedSnapshot ? (
        <AnimatedSuccess color={theme.palette.primary.main} title="¡Log guardado!">
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            {savedSnapshot.plantCount > 1 ? `${savedSnapshot.plantCount} plantas` : '1 planta'}
          </Typography>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5, justifyContent: 'center', mb: 1 }}>
            {savedSnapshot.values.ph && <Chip label={`pH ${savedSnapshot.values.ph}`} size="small" sx={{ fontWeight: 600 }} />}
            {savedSnapshot.values.phReg && <Chip label={`pH regulado ${savedSnapshot.values.phReg}`} size="small" sx={{ fontWeight: 600 }} />}
            {savedSnapshot.values.ec && <Chip label={`EC ${savedSnapshot.values.ec}`} size="small" sx={{ fontWeight: 600 }} />}
            {savedSnapshot.values.waterTemp && <Chip label={`${savedSnapshot.values.waterTemp}°C`} size="small" sx={{ fontWeight: 600 }} />}
          </Box>
          {savedSnapshot.notes && <Typography variant="caption" color="text.disabled" sx={{ mb: 3, maxWidth: 280 }}>"{savedSnapshot.notes}"</Typography>}
          <Button fullWidth variant="contained" size="large" onClick={handleLoadAnother}
            sx={{ maxWidth: 320, borderRadius: 999, py: 1.5, fontWeight: 600, textTransform: 'none', mt: savedSnapshot.notes ? 0 : 3 }}>
            Cargar otro
          </Button>
          <Button onClick={() => navigate(-1)} sx={{ mt: 1, textTransform: 'none', color: 'text.secondary' }}>Volver</Button>
        </AnimatedSuccess>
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
          Log diario
        </Typography>
        <IconButton onClick={() => navigate(-1)} size="small" sx={{ color: 'text.secondary' }}><CloseIcon /></IconButton>
      </Box>

      <WizardProgressDots total={TOTAL_STEPS} current={step} />

      {/* minHeight: 0 es necesario para que el scroll interno del paso 1
          funcione: sin esto el wrapper crece con el contenido (se nota cuando
          hay muchas plantas y se entra desde /home) y empuja el footer fuera
          de la pantalla. */}
      <Box sx={{ flex: 1, minHeight: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>

      {/* Step 0: Plant multi-select */}
      {isPlantStep && (
        <>
        <Box sx={{ flex: 1, overflow: 'auto', minHeight: 0, px: 3, pb: 1 }}>
          <AnimatedGroup sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <AnimatedItem>
              <Typography variant="caption" sx={{ fontWeight: 700, letterSpacing: 1, color: 'text.secondary', display: 'block' }}>
                SELECCIONÁ LAS PLANTAS
              </Typography>
            </AnimatedItem>

            {groupB.length > 0 && (
              <AnimatedItem>
                <Typography variant="caption" sx={{ fontWeight: 600, color: 'text.secondary', mb: 1, display: 'block' }}>
                  SIN LOG — cargar nuevo
                </Typography>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                  {ambienteSections.map((section) => section.sinLog.length > 0 && (
                    <Box key={section.key || '__sin_ambiente__'}>
                      <AmbienteLabel number={section.number} rdwc={section.rdwc} />
                      <PlantMultiSelect
                        plants={section.sinLog}
                        selectedIds={selectedPlantIds}
                        onToggle={togglePlant}
                        disabledIds={disabledIds}
                        rdwcGroups={rdwcGroups}
                        onToggleGroup={handleToggleGroup}
                      />
                    </Box>
                  ))}
                </Box>
              </AnimatedItem>
            )}

            {groupC.length > 0 && (
              <AnimatedItem>
                <Typography variant="caption" sx={{ fontWeight: 600, color: 'text.disabled', mb: 1, display: 'block' }}>
                  COMPLETAS · YA REGISTRADAS
                </Typography>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                  {ambienteSections.map((section) => section.completas.length > 0 && (
                    <Box key={section.key || '__sin_ambiente__'}>
                      <AmbienteLabel number={section.number} rdwc={section.rdwc} />
                      <PlantMultiSelect
                        plants={section.completas}
                        selectedIds={new Set()}
                        onToggle={() => {}}
                        disabledIds={disabledIds}
                        rdwcGroups={rdwcGroups}
                      />
                    </Box>
                  ))}
                </Box>
              </AnimatedItem>
            )}

            {ambienteSections.length === 0 && (
              <AnimatedItem>
                <Typography variant="body2" color="text.secondary" sx={{ textAlign: 'center', py: 4 }}>
                  No hay plantas activas
                </Typography>
              </AnimatedItem>
            )}
          </AnimatedGroup>
        </Box>

        <Box sx={{ px: 3, pb: 3, pt: 1 }}>
          <Button fullWidth variant="contained" disabled={!hasPlants} onClick={goNext}
            sx={{ borderRadius: 999, py: 1.5, fontWeight: 600, textTransform: 'none', fontSize: '1rem' }}>
            Siguiente →
          </Button>
        </Box>
        </>
      )}

      {/* Steps 1-5 (mediciones) */}
      {!isPlantStep && !isLastStep && currentStep && (
        <AnimatedGroup sx={{ flex: 1, overflow: 'auto', minHeight: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
          <AnimatedItem sx={{ flex: 1, display: 'flex' }}>
            <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', px: 3 }}>
              <Typography variant="caption" sx={{ fontWeight: 700, letterSpacing: 1.5, color: 'text.secondary' }}>
                {currentStep.label}
              </Typography>
              <Typography variant="h2" sx={{
                fontWeight: 700,
                color: currentStep.key === 'phReg' ? '#4CAF50' : theme.palette.primary.main,
                mt: 1, mb: 0.5,
                fontSize: { xs: '3rem', sm: '4rem' }, textAlign: 'center',
              }}>
                {activeFieldValue ? formatDisplay(activeFieldValue) : '-'}
              </Typography>
              {currentStep.unit && (
                <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                  {currentStep.unit}
                </Typography>
              )}
              <Typography variant="caption" color="text.disabled">
                {currentStep.hint}
              </Typography>
            </Box>
          </AnimatedItem>

          <AnimatedItem>
            <Box sx={{ px: 3, pb: 2 }}>
              <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 1 }}>
                {NUMPAD_KEYS.map((key) => (
                  key === null ? (
                    <Box key="numpad-empty" />
                  ) : (
                    <Button key={key} fullWidth onClick={() => handleKeyPress(key)}
                      sx={{ py: 2, fontSize: '1.5rem', color: 'text.primary', fontWeight: 500, '&:hover': { bgcolor: alpha(theme.palette.action.hover, 0.4) } }}>
                      {key === 'backspace' ? <BackspaceIcon /> : key}
                    </Button>
                  )
                ))}
              </Box>
            </Box>
          </AnimatedItem>

          <AnimatedItem>
            <Box sx={{ px: 3, pb: 3 }}>
              <Button fullWidth variant="contained" onClick={goNextMeasurement}
                sx={{ borderRadius: 999, py: 1.5, fontWeight: 600, textTransform: 'none', fontSize: '1rem' }}>
                Siguiente →
              </Button>
            </Box>
          </AnimatedItem>
        </AnimatedGroup>
      )}

      {/* Step 6 (Review) */}
      {isLastStep && (
        <Box sx={{ flex: 1, overflow: 'auto', minHeight: 0, px: 3 }}>
          <AnimatedGroup sx={{ display: 'flex', flexDirection: 'column', gap: 2.5, pb: 2 }}>
            <AnimatedItem>
              <ReviewHeader />
            </AnimatedItem>

            {/* Plantas afectadas */}
            <AnimatedItem>
              <ReviewSection
                label={`PLANTAS · ${selectedPlants.length}`}
                action={(
                  <Button
                    size="small"
                    onClick={() => setStep(0)}
                    sx={{ textTransform: 'none', fontWeight: 600, py: 0, minWidth: 0, color: 'text.secondary' }}
                  >
                    Cambiar
                  </Button>
                )}
              >
                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75 }}>
                  {selectedPlants.map((p) => (
                    <Chip
                      key={p.id}
                      label={p.name}
                      icon={React.createElement(STAGE_ICONS[p.etapa] || SpaIcon)}
                      size="small"
                      sx={{
                        bgcolor: alpha(STAGE_COLORS[p.etapa] || theme.palette.primary.main, 0.1),
                        color: STAGE_COLORS[p.etapa] || theme.palette.primary.main,
                        fontWeight: 600,
                        '& .MuiChip-icon': { color: STAGE_COLORS[p.etapa] || theme.palette.primary.main },
                      }}
                    />
                  ))}
                </Box>
              </ReviewSection>
            </AnimatedItem>

            {/* Fecha editable: control full-width, sin labels visibles */}
            <AnimatedItem>
              <DatePicker
                value={displayDateToDate(customDate || logDate)}
                onChange={(date) => {
                  if (date) {
                    const dd = String(date.getDate()).padStart(2, '0');
                    const mm = String(date.getMonth() + 1).padStart(2, '0');
                    const yy = date.getFullYear();
                    setCustomDate(`${dd}/${mm}/${yy}`);
                  }
                }}
                slotProps={{
                  textField: {
                    fullWidth: true,
                    size: 'small',
                    inputProps: { 'aria-label': 'Fecha del registro' },
                    sx: { '& .MuiOutlinedInput-root': { borderRadius: 999 } },
                  },
                }}
              />
            </AnimatedItem>

            {/* Medición: solo el valor, con el mismo lenguaje visual (tiles +
                colores) que el detalle de la planta. */}
            <AnimatedItem>
              <ReviewSection
                label="MEDICIÓN"
                action={(
                  <Typography variant="caption" color="text.disabled">
                    Tocá un dato para editarlo
                  </Typography>
                )}
              >
                <ReviewStatGrid>
                  {STEPS.map((s) => {
                    const raw = s.key === 'phReg'
                      ? (hasRegulation ? values.phReg : '')
                      : values[s.key];
                    if (!raw) return null;
                    return (
                      <ReviewStat
                        key={s.key}
                        label={s.label}
                        value={formatDisplay(raw)}
                        color={METRIC_COLORS[s.key] || theme.palette.primary.main}
                        onClick={() => handleEditMetric(s.key)}
                        ariaLabel={`Editar ${s.label}`}
                      />
                    );
                  })}
                </ReviewStatGrid>
              </ReviewSection>
            </AnimatedItem>

            {/* Nota opcional */}
            <AnimatedItem>
              <ReviewSection label="NOTA (OPCIONAL)">
                <TextField
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  fullWidth
                  multiline
                  minRows={1}
                  maxRows={4}
                  size="small"
                  placeholder="Ej: Cambié la solución, agregué Bio Grow..."
                  inputProps={{ 'aria-label': 'Nota' }}
                  sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
                />
              </ReviewSection>
            </AnimatedItem>
          </AnimatedGroup>
        </Box>
      )}

      {isLastStep && (
        <Box sx={{ px: 3, pb: 3, pt: 1, borderTop: `1px solid ${theme.palette.divider}` }}>
          <Button fullWidth variant="contained" disabled={!hasPlants || !allFieldsFilled || submitting} onClick={handleSubmitFull}
            sx={{ borderRadius: 999, py: 1.5, fontWeight: 600, textTransform: 'none', fontSize: '1rem' }}>
            {submitting ? 'Guardando...' : `Guardar log${selectedPlantIds.size > 1 ? ` (${selectedPlantIds.size})` : ''}`}
          </Button>
        </Box>
      )}

      </Box>

      <Snackbar open={!!snack} autoHideDuration={3000} onClose={() => setSnack('')} anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}>
        <Alert severity="error" variant="filled" onClose={() => setSnack('')} sx={{ borderRadius: 2 }}>
          {snack}
        </Alert>
      </Snackbar>
        </>
      )}
    </WizardShell>
    </LocalizationProvider>
  );
};

export default LogPlantaWizard;
