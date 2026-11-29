import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Box, Typography, IconButton, Button, Grid,
  Chip, Snackbar, Alert, alpha, TextField,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import CloseIcon from '@mui/icons-material/Close';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import BackspaceIcon from '@mui/icons-material/BackspaceOutlined';
import CheckIcon from '@mui/icons-material/Check';
import { useUserDataSlices } from '../../hooks/useUserDataSlices';
import { addPlantActivities } from '../../services/plants';
import { AnimatedGroup, AnimatedItem, AnimatedSuccess, ReviewSection } from '../../design-system';
import { getDate } from '../../utils';
import { isNativeActivationTarget } from '../../utils/keyboard';
import PlantMultiSelect from '../../components/plants/PlantMultiSelect';
import {
  buildDoseAdjustment,
  getAmbientPlants,
  getRdwcGroups,
  getRdwcSolutionVolume,
  getStageWeekInfo,
  isGrowingPlant,
  isHarvestedPlant,
  isRdwcAmbiente,
  RDWC_SATELLITE_COUNT,
  RDWC_SATELLITE_VOLUME,
  sortNutrientsByOrder,
  usesRdwcSatellites,
} from '../../components/plants/plantsHelpers';
import WizardProgressDots from '../../components/plants/WizardProgressDots';
import WizardFooter from '../../components/plants/WizardFooter';
import WizardShell from '../../components/shared/WizardShell';
import { useNumericKeypad } from '../../hooks/useNumericKeypad';

const STAGE_COLORS = { Vegetativo: '#43a047', Floracion: '#e53935' };

// Variantes claras del palette de etapas para el título sobre fondo oscuro.
const STAGE_TITLE_COLORS = {
  Germinacion: '#ce93d8',
  Vegetativo: '#81c784',
  Floracion: '#ef9a9a',
  'Lavado de Raices': '#4dd0e1',
  Secado: '#ffb74d',
  Curado: '#b0bec5',
};
const KEYPAD = ['1', '2', '3', '4', '5', '6', '7', '8', '9', ',', '0', 'backspace'];

// Cantidad con coma decimal y sin ceros de más (1.50 → "1,5").
const formatQty = (value) => {
  const n = Math.round((Number(value) || 0) * 100) / 100;
  return String(n).replace('.', ',');
};

const NuevaSolucion = () => {
  const theme = useTheme();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const userData = useUserDataSlices('plants');

  const plantId = searchParams.get('plantId') || '';

  const activePlants = useMemo(() => userData?.plants?.active
    ? Object.entries(userData.plants.active).map(([id, p]) => ({ id, ...p }))
    : [], [userData]);
  const ambientes = useMemo(() => userData?.plants?.ambientes || {}, [userData]);

  const [step, setStep] = useState(0);
  // Por defecto se prepara la solución para todo el grupo visible: todas las
  // plantas del ambiente de origen (o todas las que se muestran si no hay
  // origen). Fuera de RDWC quedan afuera las incompatibles (otra etapa u otra
  // maceta), que el multiselect muestra deshabilitadas.
  const [selectedPlantIds, setSelectedPlantIds] = useState(() => {
    const ambient = getAmbientPlants(activePlants, plantId, { excludeHarvested: true });
    const origin = activePlants.find((p) => p.id === plantId) || null;
    if (!origin || isRdwcAmbiente(ambientes, origin.ambienteId)) {
      return new Set(ambient.map((p) => p.id));
    }
    return new Set(
      ambient
        .filter((p) => p.etapa === origin.etapa && p.potVolume === origin.potVolume)
        .map((p) => p.id)
    );
  });
  const [nutrientAmounts, setNutrientAmounts] = useState({});
  // Litros elegidos en "Revisar". `null` = flujo normal (volumen calculado
  // para la maceta); 2 L se usa para un relleno y recalcula los nutrientes.
  const [waterLiters, setWaterLiters] = useState(null);
  // Porcentaje elegido con los presets (25/50/75). Se guarda aparte porque la
  // dosis se redondea a 2 decimales y la intención del usuario es el porcentaje.
  const [dosePercents, setDosePercents] = useState({});
  const [editBuffer, setEditBuffer] = useState(null);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [savedSnapshot, setSavedSnapshot] = useState(null);
  const [snack, setSnack] = useState('');
  // Checklist del paso "Revisar": se marca cada nutriente a medida que se agrega.
  // Se guarda como array para conservar el orden de chequeo: Esc desmarca el
  // último. Vive sólo en la sesión del wizard, no se guarda.
  const [checkedNutrientIds, setCheckedNutrientIds] = useState([]);
  const addedNutrients = useMemo(() => new Set(checkedNutrientIds), [checkedNutrientIds]);

  const submittingRef = useRef(false);
  const successRef = useRef(null);
  const loadAnotherRef = useRef(null);

  // Ordenados como en /nutrientes: ese orden define los steps del wizard.
  const fertilizantes = useMemo(() => {
    const aditives = userData?.plants?.aditives?.fertilizantes;
    if (!aditives) return [];
    return sortNutrientsByOrder(Object.entries(aditives).map(([id, a]) => ({ id, ...a })));
  }, [userData]);

  const originPlant = useMemo(
    () => activePlants.find((p) => p.id === plantId) || null,
    [activePlants, plantId]
  );

  const originAmbiente = originPlant?.ambienteId ? ambientes[originPlant.ambienteId] : null;
  const originIsHarvested = isHarvestedPlant(originPlant);
  const originIsRdwc = !!originAmbiente?.rdwc && !originIsHarvested;

  // Ambientes de las plantas seleccionadas (sirve para el caso sin ?id=).
  const selectedAmbienteIds = useMemo(() => {
    const ids = new Set();
    selectedPlantIds.forEach((id) => {
      const plant = activePlants.find((p) => p.id === id);
      if (plant?.ambienteId) ids.add(plant.ambienteId);
    });
    return ids;
  }, [selectedPlantIds, activePlants]);

  // El wizard opera en modo RDWC si la planta de origen está en un RDWC o si
  // las plantas seleccionadas son todas de un mismo ambiente RDWC.
  const rdwcAmbienteId = originIsHarvested
    ? null
    : originIsRdwc
      ? originPlant.ambienteId
      : selectedAmbienteIds.size === 1
        ? [...selectedAmbienteIds][0]
        : null;
  const rdwcAmbiente = rdwcAmbienteId && ambientes[rdwcAmbienteId]?.rdwc ? ambientes[rdwcAmbienteId] : null;
  const isRdwc = !!rdwcAmbiente;

  const primaryPlant = useMemo(() => {
    // La planta de origen manda mientras siga seleccionada: al preseleccionar
    // todo el grupo no queremos que cambie la etapa/semana de la receta.
    if (originPlant && (isRdwc || selectedPlantIds.has(originPlant.id))) return originPlant;
    const ids = [...selectedPlantIds];
    if (!ids.length) return originPlant;
    return activePlants.find((p) => p.id === ids[0]) || originPlant;
  }, [selectedPlantIds, activePlants, originPlant, isRdwc]);

  // Plantas del mismo ambiente que la de origen (independiente de la selección).
  const ambientPlants = useMemo(
    () => getAmbientPlants(activePlants, plantId, { excludeHarvested: true }),
    [activePlants, plantId]
  );

  // Plantas en cultivo del sistema RDWC (para calcular el volumen total).
  // Las cosechadas ya no forman parte del sistema de riego.
  const rdwcPlants = useMemo(
    () => (isRdwc
      ? activePlants.filter((p) => p.ambienteId === rdwcAmbienteId && isGrowingPlant(p))
      : []),
    [isRdwc, activePlants, rdwcAmbienteId]
  );

  // Solo son seleccionables las de la misma etapa y maceta que la planta de
  // origen. En RDWC se permite todo el ambiente: la solución es compartida.
  const disabledIds = useMemo(() => {
    if (isRdwc || !originPlant) return new Set();
    return new Set(
      ambientPlants
        .filter((p) => p.etapa !== originPlant.etapa || p.potVolume !== originPlant.potVolume)
        .map((p) => p.id)
    );
  }, [ambientPlants, originPlant, isRdwc]);

  const rdwcGroups = useMemo(() => getRdwcGroups(ambientPlants, ambientes), [ambientPlants, ambientes]);

  // Litros que se usan para calcular agua y nutrientes.
  // - Fuera de RDWC: el volumen de una maceta (cada planta se riega aparte).
  // - RDWC de 10 L: un único recipiente compartido de 10 L.
  // - RDWC de 3 L (4+1): 4 satélites de 3 L + balde central del ambiente.
  const rdwcSatellites = isRdwc && usesRdwcSatellites(primaryPlant);
  const centralVolume = Number(rdwcAmbiente?.centralVolume) || 0;
  const missingCentralVolume = rdwcSatellites && centralVolume <= 0;

  const solutionVolume = useMemo(() => {
    if (!isRdwc) return primaryPlant?.potVolume || 0;
    return getRdwcSolutionVolume(rdwcAmbiente, primaryPlant);
  }, [isRdwc, rdwcAmbiente, primaryPlant]);

  const rdwcVolumeDetail = !isRdwc
    ? ''
    : rdwcSatellites
      ? `${RDWC_SATELLITE_VOLUME * RDWC_SATELLITE_COUNT} L en satélites + ${centralVolume} L de balde central`
      : `Recipiente compartido de ${solutionVolume} L`;

  // En "Revisar" el agua se puede ajustar entre el volumen calculado para la
  // maceta (cambio de solución) y 2 L (relleno). El total de cada nutriente se
  // calcula con los litros elegidos.
  const waterOptions = useMemo(() => {
    if (!(solutionVolume > 0)) return [];
    return solutionVolume === 2 ? [2] : [solutionVolume, 2];
  }, [solutionVolume]);
  const selectedWaterLiters = waterLiters ?? solutionVolume;
  const isRefill = waterLiters !== null && waterLiters !== solutionVolume;

  const mixedStages = isRdwc && new Set(rdwcPlants.map((p) => p.etapa)).size > 1;

  const stageInfo = useMemo(() => getStageWeekInfo(primaryPlant), [primaryPlant]);

  const suggestedNutrients = useMemo(() => {
    if (!stageInfo || !primaryPlant) return [];
    const { etapa, week } = stageInfo;
    const planNutrients = userData?.plants?.plan?.[etapa]?.[week]?.nutrients || {};
    // Se recorre la biblioteca (ya ordenada) y no el plan, así el orden de los
    // pasos es el que se eligió arrastrando en /nutrientes. Los foliares no
    // forman parte de la solución: se aplican aparte con el wizard Aditivos.
    return fertilizantes
      .filter((n) => !n.foliar)
      .map((n) => {
        const mlPerL = Number(planNutrients[n.id]?.mlPerL) || 0;
        return mlPerL > 0 ? { ...n, suggestion: mlPerL } : null;
      })
      .filter(Boolean);
  }, [fertilizantes, stageInfo, primaryPlant, userData]);

  const wizardColor = STAGE_COLORS[stageInfo?.etapa] || '#43a047';
  const stageTitleColor = STAGE_TITLE_COLORS[stageInfo?.etapa] || wizardColor;

  // Título del paso de revisión: la etapa manda. Las semanas sólo aplican a
  // Vegetativo y Floracion (el resto de las etapas no tiene cronograma semanal).
  const stageTitle = stageInfo?.etapa
    ? (['Vegetativo', 'Floracion'].includes(stageInfo.etapa)
      ? `Semana ${stageInfo.week} - ${stageInfo.etapa}`
      : stageInfo.etapa)
    : '';
  const numNutrientSteps = suggestedNutrients.length;
  const totalSteps = 1 + numNutrientSteps + 1;
  const nutrientStepIndex = step - 1;
  const currentNutrient = suggestedNutrients[nutrientStepIndex] || null;
  const hasPlants = selectedPlantIds.size > 0;

  const goNext = () => setStep((s) => Math.min(s + 1, totalSteps - 1));
  const goBack = () => setStep((s) => Math.max(s - 1, 0));

  const togglePlant = (id) => {
    setSelectedPlantIds((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const toggleAdded = (id) => {
    setCheckedNutrientIds((prev) => (
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    ));
  };

  // Selección en bloque para RDWC: agrega o quita todo el ambiente de una vez.
  const handleToggleGroup = (ids, select) => {
    setSelectedPlantIds((prev) => {
      const next = new Set(prev);
      ids.forEach((id) => (select ? next.add(id) : next.delete(id)));
      return next;
    });
  };

  const getDisplayAmount = () => {
    if (editBuffer === null) {
      if (!currentNutrient) return '0';
      const existing = nutrientAmounts[currentNutrient.id];
      const val = existing !== undefined ? existing : currentNutrient.suggestion;
      return String(val).replace('.', ',');
    }
    return editBuffer || '0';
  };

  // Atajo de dosis: aplica un porcentaje de la dosis original.
  const applyDosePercent = (percent) => {
    if (!currentNutrient) return;
    const original = Number(currentNutrient.suggestion) || 0;
    const value = Math.round(original * (percent / 100) * 100) / 100;
    setDosePercents((prev) => ({ ...prev, [currentNutrient.id]: percent }));
    setEditBuffer(String(value).replace('.', ','));
  };

  // Si el usuario escribe con el numpad, el porcentaje preset deja de aplicar.
  const handleDoseInput = (value) => {
    setEditBuffer(value);
    if (!currentNutrient) return;
    setDosePercents((prev) => {
      if (prev[currentNutrient.id] === undefined) return prev;
      const next = { ...prev };
      delete next[currentNutrient.id];
      return next;
    });
  };

  const displayDose = parseFloat(getDisplayAmount().replace(',', '.')) || 0;
  const activeDosePercent = currentNutrient
    ? (dosePercents[currentNutrient.id] !== undefined
      ? dosePercents[currentNutrient.id]
      : currentNutrient.suggestion > 0
        ? Math.round((displayDose / currentNutrient.suggestion) * 100)
        : null)
    : null;

  const handleAdvanceFromNutrient = () => {
    if (!currentNutrient) return;
    const val = parseFloat(getDisplayAmount().replace(',', '.')) || 0;
    setNutrientAmounts((prev) => ({ ...prev, [currentNutrient.id]: val }));
    setEditBuffer(null);
    goNext();
  };

  const { handleKeyPress: handleNumpad } = useNumericKeypad({
    value: editBuffer !== null ? editBuffer : getDisplayAmount(),
    onChange: handleDoseInput,
    active: step > 0 && step < totalSteps - 1 && !!currentNutrient,
  });

  useEffect(() => {
    if (step > 0 && step < totalSteps - 1) {
      setEditBuffer(null);
    }
  }, [step, totalSteps, suggestedNutrients]);

  const handleSubmit = async () => {
    if (!hasPlants || (isRdwc && solutionVolume <= 0) || submittingRef.current) return;
    submittingRef.current = true;
    setSubmitting(true);
    try {
      const date = getDate();
      const nutrientList = suggestedNutrients.map((n) => {
        const appliedDose = nutrientAmounts[n.id] !== undefined ? nutrientAmounts[n.id] : n.suggestion;
        const adjustment = buildDoseAdjustment({
          originalDose: n.suggestion,
          appliedDose,
          presetPercent: dosePercents[n.id],
        });
        return {
          name: n.name,
          brand: n.brand || '',
          quantity: Math.round(adjustment.appliedDose * selectedWaterLiters * 10) / 10,
          ...adjustment,
          suggestedDose: `${adjustment.appliedDose} Ml/L`,
        };
      });
      const appliedNutrients = nutrientList.filter((n) => n.quantity > 0);
      // Registro compacto de los cambios para mostrarlos en /planta sin tener
      // que recalcular sobre `nutrients`.
      const doseAdjustments = appliedNutrients
        .filter((n) => n.edited)
        .map(({ name, originalDose, appliedDose, dosePercent }) => ({
          name,
          originalDose,
          appliedDose,
          dosePercent,
        }));
      const waterMl = selectedWaterLiters * 1000;
      const data = {
        date,
        type: 'solution',
        // Indica si la solución se cambió completa o sólo se rellenó el
        // recipiente con 2 L. Se guarda explícito para no tener que inferirlo
        // del volumen en el historial.
        solutionAction: isRefill ? 'relleno' : 'cambio de solucion',
        stage: stageInfo?.etapa || '',
        week: stageInfo?.week || 1,
        potVolume: primaryPlant?.potVolume || 0,
        ...(isRdwc ? { rdwc: true } : {}),
        nutrients: appliedNutrients,
        doseAdjustments,
        waterVolume: waterMl,
        notes: notes.trim() || '',
      };
      await addPlantActivities(Array.from(selectedPlantIds), 'irrigations', data);
      setSavedSnapshot({
        nutrients: data.nutrients,
        waterVolume: waterMl,
        notes,
        plantCount: selectedPlantIds.size,
        rdwc: isRdwc,
      });
    } catch {
      setSnack('Error al guardar');
    }
    submittingRef.current = false;
    setSubmitting(false);
  };

  const handleLoadAnother = useCallback(() => {
    setStep(0);
    setNutrientAmounts({});
    setDosePercents({});
    setEditBuffer(null);
    setWaterLiters(null);
    setNotes('');
    setSavedSnapshot(null);
    setCheckedNutrientIds([]);
  }, []);

  // En la pantalla de éxito, Enter equivale a "Cargar otra". Al desmontarse
  // WizardShell el foco puede volver al elemento que abrió el wizard, así que
  // lo movemos al botón primario; los Enter sobre controles nativos de esta
  // pantalla (por ejemplo "Volver") se dejan actuar solos.
  useEffect(() => {
    if (!savedSnapshot) return undefined;
    loadAnotherRef.current?.focus();
    const onKeyDown = (event) => {
      if (event.key !== 'Enter' || event.defaultPrevented) return;
      if (event.shiftKey || event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target;
      if (isNativeActivationTarget(target) && successRef.current?.contains(target)) return;
      event.preventDefault();
      handleLoadAnother();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [savedSnapshot, handleLoadAnother]);

  if (savedSnapshot) {
    const n = savedSnapshot;
    return (
      <WizardShell bare onClose={() => navigate(-1)}>
        <Box ref={successRef} sx={{ position: 'fixed', inset: 0, bgcolor: 'background.default', display: 'flex', flexDirection: 'column', zIndex: theme.zIndex.modal }}>
          <AnimatedSuccess color={wizardColor} title="Solucion registrada!">
            <Typography variant="body2" color="text.secondary" sx={{ mb: 0.5 }}>
              {n.plantCount > 1 ? `${n.plantCount} plantas` : '1 planta'}
            </Typography>
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5, justifyContent: 'center', mb: 1 }}>
              <Chip label={`${n.waterVolume} ml`} size="small" sx={{ fontWeight: 600 }} />
            </Box>
            {n.nutrients?.length > 0 && (
              <Typography variant="caption" color="text.disabled" sx={{ mb: 1 }}>
                {n.nutrients.map((nu) => `${nu.name} ${nu.quantity}ml`).join(' · ')}
              </Typography>
            )}
            {n.notes && <Typography variant="caption" color="text.disabled" sx={{ mb: 3, maxWidth: 280 }}>"{n.notes}"</Typography>}
            <Button ref={loadAnotherRef} fullWidth variant="contained" size="large" onClick={handleLoadAnother}
              sx={{ maxWidth: 320, bgcolor: wizardColor, color: 'white', borderRadius: 999, py: 1.5, fontWeight: 600, textTransform: 'none', '&:hover': { filter: 'brightness(0.85)' } }}>
              Cargar otra
            </Button>
            <Button onClick={() => navigate(-1)} sx={{ mt: 1, textTransform: 'none', color: 'text.secondary' }}>Volver</Button>
          </AnimatedSuccess>
        </Box>
      </WizardShell>
    );
  }

  const selectedPlants = activePlants.filter((p) => selectedPlantIds.has(p.id));

  // Receta del paso de revisión: sólo lo que efectivamente se va a preparar.
  // Cada fila conserva la dosis original (la del cronograma) y la aplicada.
  const recipeNutrients = suggestedNutrients
    .map((n) => {
      const appliedDose = nutrientAmounts[n.id] !== undefined ? nutrientAmounts[n.id] : n.suggestion;
      const adjustment = buildDoseAdjustment({
        originalDose: n.suggestion,
        appliedDose,
        presetPercent: dosePercents[n.id],
      });
      return { ...n, dose: adjustment.appliedDose, ...adjustment };
    })
    .filter((n) => n.dose > 0);

  const allRecipeChecked = recipeNutrients.every((n) => addedNutrients.has(n.id));
  const nextRecipeNutrient = recipeNutrients.find((n) => !addedNutrients.has(n.id)) || null;
  // Último chequeado que sigue formando parte de la receta (pudo quedar fuera
  // si se volvió atrás y se cambió una dosis a 0).
  const recipeIds = new Set(recipeNutrients.map((n) => n.id));
  const lastCheckedRecipeId = [...checkedNutrientIds].reverse().find((id) => recipeIds.has(id)) || null;

  // Enter en "Revisar" tilda la receta en orden: primero el siguiente
  // ingrediente pendiente y, cuando ya está todo, guarda la solución.
  const handleReviewEnter = () => {
    if (!allRecipeChecked && nextRecipeNutrient) {
      toggleAdded(nextRecipeNutrient.id);
      return;
    }
    if (allRecipeChecked) handleSubmit();
  };

  // Esc en "Revisar" desmarca el último ingrediente chequeado. Recién cuando
  // no queda ninguno, retrocede al paso anterior.
  const handleBack = () => {
    if (step === totalSteps - 1 && lastCheckedRecipeId) {
      setCheckedNutrientIds((prev) => prev.filter((id) => id !== lastCheckedRecipeId));
      return;
    }
    goBack();
  };

  return (
    <WizardShell busy={submitting}
      bare
      maxWidth={step === totalSteps - 1 ? 800 : 560}
      onBack={step > 0 ? handleBack : undefined}
      onClose={() => navigate(-1)}
      onEnter={() => {
        if (step === 0) {
          if (hasPlants) goNext();
          return;
        }
        if (currentNutrient) {
          handleAdvanceFromNutrient();
          return;
        }
        if (step === totalSteps - 1) handleReviewEnter();
      }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', px: 2, py: 1.5, borderBottom: `1px solid ${theme.palette.divider}` }}>
        {step > 0 ? <IconButton onClick={goBack} size="small"><ArrowBackIcon /></IconButton> : <Box sx={{ width: 36 }} />}
        <Typography variant="body2" sx={{ fontWeight: 600, flex: 1, textAlign: 'center' }}>Nueva Solucion</Typography>
        <IconButton onClick={() => navigate(-1)} size="small" sx={{ color: 'text.secondary' }}><CloseIcon /></IconButton>
      </Box>

      <WizardProgressDots total={totalSteps} current={step} color={wizardColor} />

      <Box sx={{ flex: 1, overflow: 'auto', display: 'flex', flexDirection: 'column' }}>

        {/* Step 0: Plants */}
        {step === 0 && (
          <Box sx={{ flex: 1, overflow: 'auto', px: 3, pt: 2, pb: 2 }}>
            <AnimatedGroup>
              <AnimatedItem><Typography variant="caption" sx={{ fontWeight: 700, letterSpacing: 1, color: 'text.secondary', mb: 1, display: 'block' }}>
                SELECCIONA LAS PLANTAS
              </Typography></AnimatedItem>

              {isRdwc && solutionVolume <= 0 && (
                <AnimatedItem>
                  <Typography variant="caption" color="error" sx={{ display: 'block', mb: 1.5 }}>
                    {missingCentralVolume
                      ? 'Falta cargar el Vol. RDWC del ambiente.'
                      : 'Falta el volumen de la maceta.'}
                  </Typography>
                </AnimatedItem>
              )}

              {isRdwc && mixedStages && (
                <AnimatedItem>
                  <Typography variant="caption" color="warning.main" sx={{ display: 'block', mb: 1.5 }}>
                    Plantas en distintas etapas: la dosis usa {primaryPlant?.etapa || 'la planta de origen'}.
                  </Typography>
                </AnimatedItem>
              )}

              <AnimatedItem>
                <PlantMultiSelect
                  plants={ambientPlants}
                  selectedIds={selectedPlantIds}
                  onToggle={togglePlant}
                  color={wizardColor}
                  disabledIds={disabledIds}
                  rdwcGroups={rdwcGroups}
                  onToggleGroup={handleToggleGroup}
                />
              </AnimatedItem>
            </AnimatedGroup>
          </Box>
        )}

        {/* Steps 1..N: Numpad per nutrient */}
        {step > 0 && step < totalSteps - 1 && currentNutrient && (
          <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
            <AnimatedGroup sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, flex: 1 }}>
              <AnimatedItem sx={{ flex: 1, display: 'flex' }}>
                <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', px: 3 }}>
                  <Box
                    sx={{
                      px: 1.25,
                      py: 0.35,
                      borderRadius: 999,
                      bgcolor: alpha(stageTitleColor, 0.12),
                      border: `1px solid ${alpha(stageTitleColor, 0.3)}`,
                    }}
                  >
                    <Typography variant="caption" sx={{ fontWeight: 700, letterSpacing: 0.5, color: stageTitleColor }}>
                      {stageTitle}
                    </Typography>
                  </Box>
                  <Typography variant="h4" sx={{ fontWeight: 800, mt: 1, textAlign: 'center', px: 2, lineHeight: 1.1 }}>
                    {currentNutrient.name}
                  </Typography>
                  <Typography variant="caption" sx={{ fontWeight: 700, letterSpacing: 1, color: 'text.secondary', mt: 0.5, mb: 1, textTransform: 'uppercase', textAlign: 'center' }}>
                    DOSIS (ml/L)
                  </Typography>
                  <Typography variant="h2" sx={{ fontWeight: 800, color: wizardColor, lineHeight: 1.1 }}>
                    {getDisplayAmount()}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">ml</Typography>

                  <Box sx={{ display: 'flex', gap: 1, mt: 1.25 }}>
                    {[25, 50, 75].map((pct) => {
                      const active = activeDosePercent === pct;
                      return (
                        <Button
                          key={pct}
                          size="small"
                          variant={active ? 'contained' : 'outlined'}
                          onClick={(event) => {
                            applyDosePercent(pct);
                            // Sin foco en el botón, el próximo Enter ejecuta la
                            // acción del wizard (avanzar) y no reaplica el preset.
                            event.currentTarget.blur();
                          }}
                          sx={{
                            minWidth: 68,
                            borderRadius: 999,
                            fontWeight: 700,
                            textTransform: 'none',
                            color: active ? '#fff' : wizardColor,
                            bgcolor: active ? wizardColor : 'transparent',
                            borderColor: alpha(wizardColor, 0.5),
                            '&:hover': {
                              bgcolor: active ? wizardColor : alpha(wizardColor, 0.08),
                              borderColor: wizardColor,
                            },
                          }}
                        >
                          {pct}%
                        </Button>
                      );
                    })}
                  </Box>
                </Box>
              </AnimatedItem>
              <AnimatedItem>
                <Box sx={{ px: 3, pb: 1 }}>
                  <Grid container spacing={1}>
                    {KEYPAD.map((k) => (
                      <Grid item xs={4} key={k}>
                        <Button fullWidth onClick={(event) => {
                          handleNumpad(k);
                          // Igual que en los presets: Enter debe avanzar, no
                          // volver a pulsar la tecla que quedó enfocada.
                          event.currentTarget.blur();
                        }}
                          sx={{ py: 1.25, fontSize: '1.35rem', color: 'text.primary', fontWeight: 500, '&:hover': { bgcolor: alpha(theme.palette.action.hover, 0.4) } }}>
                          {k === 'backspace' ? <BackspaceIcon /> : k}
                        </Button>
                      </Grid>
                    ))}
                  </Grid>
                </Box>
              </AnimatedItem>
            </AnimatedGroup>
          </Box>
        )}

        {/* Step N+1: Review — receta a preparar */}
        {step === totalSteps - 1 && (
          <Box sx={{ flex: 1, overflow: 'auto', px: 3, pt: 2, pb: 3 }}>
            <Box sx={{ width: '100%', maxWidth: { xs: 560, md: 740 }, mx: 'auto' }}>
              {/* En desktop el resumen queda a la izquierda y el checklist a la
                  derecha, así entra sin scroll en el sheet. En mobile se apila
                  en el mismo orden de lectura (contexto → receta → nota). */}
              <AnimatedGroup
                sx={{
                  display: 'grid',
                  gridTemplateColumns: { xs: '1fr', md: 'minmax(0, 0.95fr) minmax(0, 1.05fr)' },
                  gridTemplateAreas: {
                    xs: '"header" "context" "recipe" "note"',
                    md: '"header header" "context recipe" "note recipe"',
                  },
                  gap: { xs: 2, md: 2.5 },
                  alignItems: 'start',
                }}
              >
                {stageTitle && (
                  <AnimatedItem sx={{ gridArea: 'header' }}>
                    <Typography variant="h4" sx={{ fontWeight: 800, textAlign: 'center', lineHeight: 1.15, color: stageTitleColor }}>
                      {stageTitle}
                    </Typography>
                  </AnimatedItem>
                )}

                {/* Contexto: plantas + agua */}
                <AnimatedItem sx={{ gridArea: 'context' }}>
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                    <ReviewSection label="SE APLICA A">
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                        {selectedPlants.map((p) => (
                          <Chip key={p.id} label={p.name} size="small"
                            sx={{ bgcolor: alpha(wizardColor, 0.14), color: wizardColor, fontWeight: 600 }} />
                        ))}
                      </Box>
                    </ReviewSection>

                    {/* Base: agua (resumen compacto y editable) */}
                    <Box sx={{ borderRadius: 3, border: `1px solid ${theme.palette.divider}`, bgcolor: alpha(wizardColor, 0.06), px: 2, py: 1.5, textAlign: 'center' }}>
                      <Typography variant="caption" sx={{ fontWeight: 700, letterSpacing: 1, color: 'text.secondary', display: 'block', mb: 0.5 }}>
                        PREPARAR
                      </Typography>
                      <Box sx={{ display: 'flex', alignItems: 'baseline', justifyContent: 'center', gap: 0.75, flexWrap: 'wrap' }}>
                        <Typography variant="h4" sx={{ fontWeight: 800, color: wizardColor, lineHeight: 1 }}>
                          {formatQty(selectedWaterLiters)} L
                        </Typography>
                        <Typography variant="body2" color="text.secondary">de agua</Typography>
                      </Box>
                      {waterOptions.length > 1 && (
                        <Box sx={{ display: 'flex', justifyContent: 'center', gap: 1, mt: 1.25 }}>
                          {waterOptions.map((liters) => {
                            const selected = selectedWaterLiters === liters;
                            return (
                              <Button
                                key={liters}
                                size="small"
                                variant={selected ? 'contained' : 'outlined'}
                                aria-pressed={selected}
                                onClick={(event) => {
                                  setWaterLiters(liters);
                                  // Sin foco en el botón, el próximo Enter sigue
                                  // el checklist en vez de re-elegir el volumen.
                                  event.currentTarget.blur();
                                }}
                                sx={{
                                  minWidth: 64,
                                  borderRadius: 999,
                                  fontWeight: 700,
                                  textTransform: 'none',
                                  color: selected ? '#fff' : wizardColor,
                                  bgcolor: selected ? wizardColor : 'transparent',
                                  borderColor: alpha(wizardColor, 0.5),
                                  '&:hover': {
                                    bgcolor: selected ? wizardColor : alpha(wizardColor, 0.08),
                                    borderColor: wizardColor,
                                  },
                                }}
                              >
                                {formatQty(liters)} L
                              </Button>
                            );
                          })}
                        </Box>
                      )}
                      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.75 }}>
                        {isRefill ? 'Relleno' : 'Cambio de solución'}
                      </Typography>
                      {isRdwc && (
                        <Typography variant="caption" color="text.disabled" sx={{ display: 'block', mt: 0.5 }}>
                          {rdwcVolumeDetail} · {rdwcPlants.length} plantas
                        </Typography>
                      )}
                    </Box>
                  </Box>
                </AnimatedItem>

                {/* Receta */}
                <AnimatedItem sx={{ gridArea: 'recipe' }}>
                  <Box sx={{ borderRadius: 3, border: `1px solid ${theme.palette.divider}`, bgcolor: 'background.paper', overflow: 'hidden' }}>
                    {/* Ingredientes, en el orden elegido en /nutrientes */}
                    {recipeNutrients.length === 0 ? (
                      <Typography variant="body2" color="text.secondary" sx={{ px: 2.5, py: 2 }}>
                        No hay nutrientes con dosis para esta semana.
                      </Typography>
                    ) : (
                      <Box>
                        {recipeNutrients.map((n, i) => {
                          const total = Math.round(n.dose * selectedWaterLiters * 10) / 10;
                          const isAdded = addedNutrients.has(n.id);
                          return (
                            <Box
                              key={n.id}
                              role="checkbox"
                              data-wizard-list-item=""
                              aria-checked={isAdded}
                              aria-label={`${n.name}, ${formatQty(total)} ml${n.edited && n.dosePercent != null ? ` (${n.dosePercent}% de la dosis original)` : ''}`}
                              tabIndex={0}
                              onClick={() => toggleAdded(n.id)}
                              onKeyDown={(e) => {
                                // Enter sigue el flujo secuencial del wizard;
                                // Espacio tilda/destilda este ingrediente.
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  handleReviewEnter();
                                  return;
                                }
                                if (e.key === ' ' || e.key === 'Spacebar') {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  toggleAdded(n.id);
                                }
                              }}
                              sx={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: 1.5,
                                px: 2.5,
                                py: 1.5,
                                cursor: 'pointer',
                                borderTop: i > 0 ? '1px solid' : 'none',
                                borderColor: 'divider',
                                transition: 'background-color 0.15s',
                                // Ya agregado: fondo más oscuro (opuesto al hover).
                                bgcolor: isAdded ? alpha(theme.palette.common.black, 0.42) : 'transparent',
                                '&:hover': {
                                  bgcolor: isAdded
                                    ? alpha(theme.palette.common.black, 0.52)
                                    : alpha(theme.palette.action.hover, 0.25),
                                },
                                '&:focus-visible': { outline: `2px solid ${wizardColor}`, outlineOffset: -2 },
                              }}
                            >
                              <Box
                                sx={{
                                  width: 26,
                                  height: 26,
                                  borderRadius: '50%',
                                  flexShrink: 0,
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  bgcolor: isAdded ? wizardColor : alpha(wizardColor, 0.14),
                                  color: isAdded ? '#fff' : wizardColor,
                                  fontSize: '0.75rem',
                                  fontWeight: 700,
                                  transition: 'background-color 0.15s, color 0.15s',
                                }}
                              >
                                {isAdded ? <CheckIcon sx={{ fontSize: 16 }} /> : i + 1}
                              </Box>
                              <Box sx={{ flex: 1, minWidth: 0 }}>
                                <Typography
                                  variant="subtitle1"
                                  sx={{
                                    fontWeight: 600,
                                    lineHeight: 1.2,
                                    color: isAdded ? 'text.secondary' : 'text.primary',
                                    textDecoration: isAdded ? 'line-through' : 'none',
                                  }}
                                  noWrap
                                >
                                  {n.name}
                                </Typography>
                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, flexWrap: 'wrap', mt: 0.25 }}>
                                  {n.edited && (
                                    <Typography variant="caption" sx={{ color: 'text.disabled', textDecoration: 'line-through', lineHeight: 1.2 }}>
                                      {formatQty(n.originalDose)} ml/L
                                    </Typography>
                                  )}
                                  <Typography variant="caption" color="text.secondary" sx={{ lineHeight: 1.2 }}>
                                    {formatQty(n.dose)} ml/L
                                  </Typography>
                                  {n.edited && n.dosePercent != null && (
                                    <Box
                                      component="span"
                                      sx={{
                                        px: 0.5,
                                        borderRadius: 999,
                                        bgcolor: alpha(wizardColor, 0.14),
                                        color: wizardColor,
                                        fontWeight: 700,
                                        fontSize: '0.62rem',
                                        lineHeight: 1.4,
                                      }}
                                    >
                                      {n.dosePercent}%
                                    </Box>
                                  )}
                                </Box>
                              </Box>
                              <Box sx={{ textAlign: 'right', flexShrink: 0 }}>
                                <Typography
                                  variant="h6"
                                  sx={{
                                    fontWeight: 800,
                                    color: isAdded ? 'text.secondary' : wizardColor,
                                    whiteSpace: 'nowrap',
                                    lineHeight: 1.1,
                                  }}
                                >
                                  {formatQty(total)} ml
                                </Typography>
                              </Box>
                            </Box>
                          );
                        })}
                      </Box>
                    )}
                  </Box>
                </AnimatedItem>

                <AnimatedItem sx={{ gridArea: 'note' }}>
                  <TextField label="Nota (opcional)" value={notes} onChange={(e) => setNotes(e.target.value)}
                    fullWidth multiline rows={2}
                    placeholder="Ej: Solución para etapa vegetativo..."
                    sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }} />
                </AnimatedItem>
              </AnimatedGroup>
            </Box>
          </Box>
        )}
      </Box>

      {/* Footer */}
      {step < totalSteps - 1 ? (
        step === 0 ? (
          <WizardFooter
            label="Siguiente"
            disabled={!hasPlants || (isRdwc && solutionVolume <= 0)}
            onClick={goNext}
            color={wizardColor}
          />
        ) : currentNutrient ? (
          <WizardFooter
            label={nutrientStepIndex < numNutrientSteps - 1
              ? `Siguiente (${nutrientStepIndex + 1}/${numNutrientSteps})`
              : 'Revisar'}
            onClick={handleAdvanceFromNutrient}
            color={wizardColor}
          />
        ) : null
      ) : (
        <WizardFooter
          label={`Guardar solucion${selectedPlantIds.size > 1 ? ` (${selectedPlantIds.size})` : ''}`}
          disabled={!hasPlants || (isRdwc && solutionVolume <= 0) || !allRecipeChecked}
          onClick={handleSubmit}
          loading={submitting}
          color={wizardColor}
        />
      )}

      <Snackbar open={!!snack} autoHideDuration={3000} onClose={() => setSnack('')} anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}>
        <Alert severity="error" variant="filled" onClose={() => setSnack('')} sx={{ borderRadius: 2 }}>{snack}</Alert>
      </Snackbar>
    </WizardShell>
  );
};

export default NuevaSolucion;
