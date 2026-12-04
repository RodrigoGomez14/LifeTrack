import React, { useState, useRef, useMemo, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useShallow } from 'zustand/react/shallow';
import {
  Box, Typography, IconButton, TextField,
  Alert, alpha, Chip, Button,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import CloseIcon from '@mui/icons-material/Close';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import PhotoCameraIcon from '@mui/icons-material/PhotoCamera';
import PhotoLibraryIcon from '@mui/icons-material/PhotoLibrary';
import DeleteIcon from '@mui/icons-material/Delete';
import { AdapterDateFns } from '@mui/x-date-pickers/AdapterDateFns';
import { LocalizationProvider, DatePicker } from '@mui/x-date-pickers';
import { es } from 'date-fns/locale';
import { getDate, compressPhoto, blobToDataUrl, formatFileSize } from '../../utils';
import { useUserDataSlices } from '../../hooks/useUserDataSlices';
import { enqueuePhotoUpload, usePhotoUploadQueue } from '../../services/photoUploadQueue';
import { useIsDesktop } from '../../hooks/useIsDesktop';
import PlantMultiSelect from '../../components/plants/PlantMultiSelect';
import {
  getAmbientPlants,
  getInitialPhotoSelection,
  getNextPlantInGroup,
  getPhotoOrderEntries,
  getPhotoOrderPlants,
  getPhotoShotsForPlants,
  getPlantIdsWithAnyPhotoToday,
  getPlantIdsWithPhotosUploadedToday,
  getProfilePhotoShotKey,
} from '../../components/plants/plantsHelpers';
import WizardProgressDots from '../../components/plants/WizardProgressDots';
import WizardFooter from '../../components/plants/WizardFooter';
import WizardShell from '../../components/shared/WizardShell';
import PlantPhotoCamera from '../../components/plants/PlantPhotoCamera';
import PhotoUploadStatus from '../../components/plants/PhotoUploadStatus';
import { AnimatedStep, ReviewHeader, ReviewSection, ReviewDateRow } from '../../design-system';

const COLOR = '#FF9800';
const MAX_SOURCE_BYTES = 10 * 1024 * 1024;

let heic2any;
try { heic2any = require('heic2any'); } catch (e) {}

const formatDate = (date) => {
  if (!date) return getDate();
  const d = new Date(date);
  const day = d.getDate().toString().padStart(2, '0');
  const month = (d.getMonth() + 1).toString().padStart(2, '0');
  const year = d.getFullYear();
  return `${day}/${month}/${year}`;
};

// HEIC no se decodifica en <img>: se convierte antes de comprimir.
const prepareSource = async (file) => {
  const isHeic = file.name.toLowerCase().endsWith('.heic') || file.type.toLowerCase().includes('heic');
  if (!isHeic) return file;
  try {
    if (!heic2any) heic2any = (await import('heic2any')).default;
    return await heic2any({ blob: file, toType: 'image/webp', quality: 0.9 });
  } catch {
    return file;
  }
};

const NewPhoto = () => {
  const theme = useTheme();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const userData = useUserDataSlices('plants');
  const isDesktop = useIsDesktop();
  // El input de archivos queda solo para la galería: la cámara es in-app
  // (getUserMedia), que es la única forma de que también funcione en desktop.
  const galleryInputRef = useRef(null);

  const plantId = searchParams.get('plantId') || '';

  const activePlants = useMemo(
    () => (userData?.plants?.active
      ? Object.entries(userData.plants.active).map(([id, p]) => ({ id, ...p }))
      : []),
    [userData?.plants?.active]
  );
  const ambientes = useMemo(() => userData?.plants?.ambientes || {}, [userData]);

  const [step, setStep] = useState(0);
  // Mapa key → { full, thumb, preview, size } con las tomas ya comprimidas.
  const [shots, setShots] = useState({});
  const [photoDate, setPhotoDate] = useState(new Date());
  const [description, setDescription] = useState('');
  const [isDragActive, setIsDragActive] = useState(false);
  const [error, setError] = useState(null);
  const [isProcessingFile, setIsProcessingFile] = useState(false);

  const filteredPlants = useMemo(() => getAmbientPlants(activePlants, plantId), [activePlants, plantId]);

  // Lotes que todavía están en la cola (incluido el que se acaba de encolar).
  // Bloquean la planta de inmediato, antes de que la escritura llegue a
  // `plants/active`, para que no se pueda volver a seleccionar.
  const uploadingPlantIds = usePhotoUploadQueue(
    useShallow((state) => state.batches.flatMap((batch) => batch.plantIds))
  );

  // Plantas que no se pueden volver a fotografiar hoy: ya completaron el set
  // de tomas o tienen un lote en curso.
  const lockedPlantIds = useMemo(() => {
    const ids = getPlantIdsWithPhotosUploadedToday(activePlants);
    uploadingPlantIds.forEach((id) => ids.add(id));
    return ids;
  }, [activePlants, uploadingPlantIds]);

  // Ambiente de la planta de origen: define el orden de las plantas en el paso 1.
  const originPlant = useMemo(
    () => (plantId ? activePlants.find((plant) => plant.id === plantId) : null),
    [activePlants, plantId]
  );
  const ambiente = originPlant?.ambienteId
    ? ambientes[originPlant.ambienteId] || null
    : null;

  // Paso 1: mismas posiciones que el orden de fotos. Las plantas con número
  // repetido no se descartan: completan los lugares libres antes de que quede
  // una fila desactivada para el número que hoy no tiene planta.
  const photoPlantEntries = useMemo(
    () => (ambiente
      ? getPhotoOrderEntries(filteredPlants, ambiente)
      : filteredPlants.map((plant) => ({ number: null, plant }))),
    [ambiente, filteredPlants]
  );

  const selectablePlants = useMemo(
    () => photoPlantEntries.map(({ number, plant }) => (
      plant || {
        id: `__missing_plant_${number}__`,
        name: `Planta ${number}`,
        etapa: 'Sin planta',
        placeholder: true,
      }
    )),
    [photoPlantEntries]
  );

  const selectableDisabledIds = useMemo(() => {
    const ids = new Set(lockedPlantIds);
    selectablePlants.forEach((plant) => {
      if (plant.placeholder) ids.add(plant.id);
    });
    return ids;
  }, [lockedPlantIds, selectablePlants]);

  // Preselección del paso 1. Si el ambiente todavía no tiene fotos de hoy, el
  // loop arranca por la primera planta del orden guardado aunque se haya
  // entrado desde otra; si ya hay fotos, se respeta la planta de origen.
  // Nunca se preselecciona una planta bloqueada.
  const photosTodayIds = useMemo(
    () => getPlantIdsWithAnyPhotoToday(activePlants),
    [activePlants]
  );
  const ambienteLoopStarted = useMemo(
    () => filteredPlants.some((plant) => (
      photosTodayIds.has(plant.id) || uploadingPlantIds.includes(plant.id)
    )),
    [filteredPlants, photosTodayIds, uploadingPlantIds]
  );

  const [selectedPlantIds, setSelectedPlantIds] = useState(() => getInitialPhotoSelection(
    activePlants,
    ambientes,
    plantId,
    { loopStarted: ambienteLoopStarted, excludeIds: lockedPlantIds }
  ));

  const selectedPlants = useMemo(
    () => activePlants.filter((p) => selectedPlantIds.has(p.id)),
    [activePlants, selectedPlantIds]
  );

  // Defensa extra: una planta bloqueada nunca cuenta como selección válida
  // aunque el estado todavía no se haya depurado.
  const hasSelectablePlant = useMemo(
    () => [...selectedPlantIds].some((id) => !lockedPlantIds.has(id)),
    [selectedPlantIds, lockedPlantIds]
  );

  // El set de tomas depende de la etapa de las plantas elegidas: germinación
  // sólo raíces; vegetativo lejano + raíces; desde floración, las tres.
  const shotsForSelection = useMemo(() => getPhotoShotsForPlants(selectedPlants), [selectedPlants]);
  const reviewStep = shotsForSelection.length + 1;
  const stepsTotal = shotsForSelection.length + 2;
  const shotOfStep = (target) => (
    target >= 1 && target <= shotsForSelection.length ? shotsForSelection[target - 1] : null
  );

  const selectedShots = shotsForSelection.filter((s) => shots[s.key]).map((s) => ({ ...s, photo: shots[s.key] }));
  const totalSize = selectedShots.reduce((sum, s) => sum + s.photo.size + s.photo.thumb.size, 0);

  // Si la selección cambia y el wizard pasa a tener menos pasos, no dejar el
  // índice apuntando a un paso que ya no existe.
  useEffect(() => {
    setStep((current) => Math.min(current, stepsTotal - 1));
  }, [stepsTotal]);

  // Si una planta pasa a estar bloqueada (se completó su carga o entró a la
  // cola), se saca de la selección para que no se pueda reenviar.
  useEffect(() => {
    setSelectedPlantIds((prev) => {
      const next = new Set([...prev].filter((id) => !lockedPlantIds.has(id)));
      return next.size === prev.size ? prev : next;
    });
  }, [lockedPlantIds]);

  // Mobile: cámara nativa. El tap de "Siguiente" abre el selector de cámara en
  // el mismo gesto, así no hay ni un toque extra ni popup de permisos.
  const captureInputRef = useRef(null);
  const pendingShotRef = useRef(null);

  const goNext = () => {
    const next = Math.min(step + 1, stepsTotal - 1);
    const nextShot = shotOfStep(next);
    if (!isDesktop && nextShot && !shots[nextShot.key] && captureInputRef.current) {
      pendingShotRef.current = nextShot.key;
      captureInputRef.current.click();
    }
    setStep(next);
  };

  const goBack = () => setStep((s) => Math.max(s - 1, 0));

  const openNativeCamera = (shotKey) => {
    pendingShotRef.current = shotKey;
    captureInputRef.current?.click();
  };

  const togglePlant = (id) => {
    setSelectedPlantIds((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  // Comprime al elegir: el peso real se ve antes de gastar cuota. El perfil
  // depende de la toma: el cercano prioriza resolución para el zoom del visor.
  const handleShotSelect = async (shotKey, file) => {
    if (!file || isProcessingFile) return;
    if (!file.type.startsWith('image/') && !file.name.toLowerCase().endsWith('.heic')) {
      setError('El archivo no es una imagen');
      return;
    }
    if (file.size > MAX_SOURCE_BYTES) {
      setError('La imagen supera los 10MB');
      return;
    }

    setIsProcessingFile(true);
    setError(null);
    try {
      const source = await prepareSource(file);
      const { full, thumb } = await compressPhoto(source, shotKey);
      const preview = await blobToDataUrl(full);
      setShots((prev) => ({ ...prev, [shotKey]: { full, thumb, preview, size: full.size } }));
    } catch {
      setError('No se pudo procesar la imagen');
    }
    setIsProcessingFile(false);
  };

  const clearShot = (shotKey) => {
    setShots((prev) => {
      const next = { ...prev };
      delete next[shotKey];
      return next;
    });
  };

  const handleDrop = (e, shotKey) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragActive(false);
    if (e.dataTransfer.files?.[0]) handleShotSelect(shotKey, e.dataTransfer.files[0]);
  };

  // Una foto = un blob. Las plantas elegidas comparten la misma URL en vez de
  // generar una copia por planta. Ojo: si algún día se agrega borrado de fotos,
  // hay que chequear que ninguna otra planta siga apuntando al mismo storagePath.
  const resetForNextPlant = (completedPlantIds) => {
    // Vuelve al paso de plantas con la siguiente del mismo ambiente (el grupo
    // ya viene filtrado por `plantId`). Se saltean las plantas que ya no se
    // pueden cargar; si no hay siguiente, arranca sin ninguna seleccionada.
    //
    // El orden de avance es el configurado en el ambiente para las plantas
    // separadas de 3 L. Se resuelve desde las plantas recién cargadas, así
    // también funciona si se entró al wizard sin `plantId`.
    const completedPlants = completedPlantIds
      .map((id) => activePlants.find((plant) => plant.id === id))
      .filter(Boolean);
    const ambienteId = completedPlants[0]?.ambienteId;
    const ambiente = ambienteId ? ambientes[ambienteId] : null;
    const orderedPlants = getPhotoOrderPlants(filteredPlants, ambiente);
    const blocked = new Set([...lockedPlantIds, ...completedPlantIds]);
    const nextPlant = getNextPlantInGroup(orderedPlants, completedPlantIds, blocked);
    setSelectedPlantIds(nextPlant ? new Set([nextPlant.id]) : new Set());
    setStep(0);
    setShots({});
    setPhotoDate(new Date());
    setDescription('');
    setError(null);
  };

  // El submit no espera a que suban las fotos: encola el lote y vuelve al paso
  // de plantas para que el usuario pueda seguir con la próxima.
  const handleSubmit = () => {
    if (selectedShots.length === 0 || !hasSelectablePlant) return;

    const plantIds = Array.from(selectedPlantIds).filter((id) => !lockedPlantIds.has(id));
    if (plantIds.length === 0) return;
    const plantsById = new Map(activePlants.map((plant) => [plant.id, plant]));
    enqueuePhotoUpload({
      plantIds,
      // La toma que actualiza el perfil depende de la etapa de cada planta
      // (cercano en floración, lejano en el resto). Se resuelve al encolar y
      // se incluye una entrada por cada planta del lote.
      profileShotByPlant: Object.fromEntries(
        plantIds.map((id) => [id, getProfilePhotoShotKey(plantsById.get(id))])
      ),
      date: formatDate(photoDate),
      description,
      shots: selectedShots.map(({ key, label, photo }) => ({
        key,
        label,
        photo: { full: photo.full, thumb: photo.thumb },
      })),
    });
    resetForNextPlant(plantIds);
  };

  const canSubmit = selectedShots.length > 0 && hasSelectablePlant;

  // Un paso solo avanza si cumplió su requisito (plantas elegidas / toma cargada).
  const canAdvance = (target) => {
    if (target === 0) return hasSelectablePlant;
    const shot = shotOfStep(target);
    return shot ? Boolean(shots[shot.key]) : true;
  };

  const currentShot = shotOfStep(step);
  const currentSlot = currentShot ? shots[currentShot.key] : null;

  return (
    <WizardShell bare onBack={step > 0 ? goBack : undefined} onClose={() => navigate(-1)} onEnter={() => {
      if (step < stepsTotal - 1) {
        if (canAdvance(step)) goNext();
      } else if (canSubmit) handleSubmit();
    }}>
      {/* Header */}
      <Box sx={{ display: 'flex', alignItems: 'center', px: 2, py: 1.5, borderBottom: `1px solid ${theme.palette.divider}` }}>
        {step > 0 ? (
          <IconButton onClick={goBack} size="small"><ArrowBackIcon /></IconButton>
) : (
            <Box sx={{ width: 36 }} />
          )}
        <Typography variant="body2" sx={{ fontWeight: 600, flex: 1, textAlign: 'center' }}>Nueva foto</Typography>
        <IconButton onClick={() => navigate(-1)} size="small" sx={{ color: 'text.secondary' }}><CloseIcon /></IconButton>
      </Box>

      <WizardProgressDots total={stepsTotal} current={step} color={COLOR} />

      {/* Estado de la cola: las fotos del lote anterior siguen subiendo mientras
          el usuario avanza con la próxima planta. */}
      <PhotoUploadStatus inline color={COLOR} />

      {/* Mobile: cámara nativa. Vive acá para poder dispararse desde el tap de
          "Siguiente" en el mismo gesto (un click programático desde un efecto
          lo bloquearía el navegador). */}
      {!isDesktop && (
        <input
          ref={captureInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={(e) => {
            const file = e.target.files?.[0];
            const shotKey = pendingShotRef.current;
            if (file && shotKey) handleShotSelect(shotKey, file);
            pendingShotRef.current = null;
            e.target.value = '';
          }}
          style={{ position: 'fixed', width: 1, height: 1, opacity: 0, pointerEvents: 'none', top: 0, left: 0 }}
        />
      )}

      <AnimatedStep step={step} sx={{ flex: 1, overflow: 'auto', px: 3, pb: 3, display: 'flex', flexDirection: 'column', gap: 2 }}>

        {/* Paso 0: plantas */}
        {step === 0 && (
          <Box>
            <Typography variant="caption" sx={{ fontWeight: 700, letterSpacing: 1, color: 'text.secondary', mb: 1, display: 'block' }}>
              SELECCIONÁ LAS PLANTAS
            </Typography>
            <PlantMultiSelect
              plants={selectablePlants}
              selectedIds={selectedPlantIds}
              onToggle={togglePlant}
              color={COLOR}
              disabledIds={selectableDisabledIds}
            />
          </Box>
        )}

        {/* Pasos 1..N: la cámara es el paso; al capturar se reemplaza por la revisión de la toma */}
        {currentShot && (
          <Box
            onDragOver={(e) => { e.preventDefault(); setIsDragActive(true); }}
            onDragLeave={() => setIsDragActive(false)}
            onDrop={(e) => handleDrop(e, currentShot.key)}
            sx={{
              display: 'flex',
              flexDirection: 'column',
              gap: 2,
              borderRadius: 3,
              outline: isDragActive ? `2px dashed ${COLOR}` : 'none',
              outlineOffset: 4,
            }}
          >
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
              <Typography variant="caption" sx={{ fontWeight: 700, letterSpacing: 1, color: 'text.secondary' }}>
                {currentShot.label.toUpperCase()}
              </Typography>
              {!currentSlot && (
                <Button
                  size="small"
                  onClick={() => galleryInputRef.current?.click()}
                  sx={{ textTransform: 'none', color: 'text.secondary', fontWeight: 500, py: 0, minWidth: 0, fontSize: 12 }}
                >
                  {isDesktop ? 'Elegir archivo' : 'Galería'}
                </Button>
              )}
            </Box>

            <input
              ref={galleryInputRef}
              type="file"
              accept="image/*,.heic,.HEIC"
              onChange={(e) => { const file = e.target.files?.[0]; if (file) handleShotSelect(currentShot.key, file); e.target.value = ''; }}
              style={{ display: 'none' }}
            />

            {/*
              Desktop: cámara in-app (getUserMedia). Queda montada durante los
              pasos para no reiniciar el stream entre tomas.
            */}
            {isDesktop && (
              <Box sx={{ display: currentSlot ? 'none' : 'block' }}>
                <PlantPhotoCamera
                  color={COLOR}
                  busy={isProcessingFile}
                  active={!currentSlot}
                  onBack={goBack}
                  onCapture={(file) => handleShotSelect(currentShot.key, file)}
                />
                {isProcessingFile && (
                  <Typography variant="caption" color="text.secondary" textAlign="center" sx={{ display: 'block', mt: 1 }}>
                    Comprimiendo…
                  </Typography>
                )}
              </Box>
            )}

            {/* Mobile: la cámara nativa ya se abrió al avanzar. Esto es el
                fallback si el usuario la canceló. */}
            {!isDesktop && !currentSlot && (
              <Box
                onClick={() => { if (!isProcessingFile) openNativeCamera(currentShot.key); }}
                sx={{
                  border: `2px dashed ${theme.palette.divider}`,
                  borderRadius: 3,
                  py: 6,
                  textAlign: 'center',
                  cursor: 'pointer',
                  '&:hover': { borderColor: COLOR, bgcolor: alpha(COLOR, 0.04) },
                }}
              >
                <PhotoCameraIcon sx={{ fontSize: 48, color: 'text.disabled', mb: 1 }} />
                <Typography variant="body2" color="text.secondary">
                  {isProcessingFile ? 'Comprimiendo…' : 'Tocá para abrir la cámara'}
                </Typography>
              </Box>
            )}

            {currentSlot?.preview && (
              <Box sx={{ position: 'relative', borderRadius: 3, overflow: 'hidden', border: `1px solid ${theme.palette.divider}` }}>
                <Box component="img" src={currentSlot.preview} sx={{ width: '100%', display: 'block' }} />
                <Box sx={{ position: 'absolute', left: 8, right: 8, bottom: 8, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
                  <Chip label={formatFileSize(currentSlot.size)} size="small"
                    sx={{ bgcolor: alpha('#000', 0.6), color: '#fff', fontWeight: 600, backdropFilter: 'blur(4px)' }} />
                  <Box sx={{ display: 'flex', gap: 1 }}>
                    <IconButton aria-label="Sacar otra foto"
                      onClick={() => { if (isDesktop) clearShot(currentShot.key); else openNativeCamera(currentShot.key); }}
                      sx={{ bgcolor: alpha('#fff', 0.9), width: 28, height: 28, '&:hover': { bgcolor: '#fff' } }}>
                      <PhotoCameraIcon sx={{ fontSize: 16 }} />
                    </IconButton>
                    <IconButton aria-label="Elegir de la galería" onClick={() => galleryInputRef.current?.click()}
                      sx={{ bgcolor: alpha('#fff', 0.9), width: 28, height: 28, '&:hover': { bgcolor: '#fff' } }}>
                      <PhotoLibraryIcon sx={{ fontSize: 16 }} />
                    </IconButton>
                    <IconButton aria-label="Quitar foto" onClick={() => clearShot(currentShot.key)}
                      sx={{ bgcolor: alpha('#fff', 0.9), width: 28, height: 28, '&:hover': { bgcolor: alpha(theme.palette.error.main, 0.15), color: 'error.main' } }}>
                      <DeleteIcon sx={{ fontSize: 16 }} />
                    </IconButton>
                  </Box>
                </Box>
              </Box>
            )}

            {error && (
              <Alert severity="error" onClose={() => setError(null)} sx={{ borderRadius: 2 }}>{error}</Alert>
            )}
          </Box>
        )}

        {/* Revisar + fecha + descripción + subir */}
        {step === reviewStep && (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
            <ReviewHeader />

            {selectedPlants.length > 0 && (
              <ReviewSection label={`PLANTAS · ${selectedPlants.length}`}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, flexWrap: 'wrap' }}>
                  {selectedPlants.map((p) => (
                    <Chip key={p.id} label={p.name} size="small"
                      sx={{ bgcolor: alpha(COLOR, 0.1), color: COLOR, fontWeight: 600 }} />
                  ))}
                </Box>
              </ReviewSection>
            )}

            <ReviewSection label="FECHA">
              <ReviewDateRow>
                <LocalizationProvider dateAdapter={AdapterDateFns} adapterLocale={es}>
                  <DatePicker
                    value={photoDate}
                    onChange={(date) => setPhotoDate(date)}
                    slotProps={{ textField: { size: 'small', sx: { '& .MuiOutlinedInput-root': { borderRadius: 2 } } } }}
                  />
                </LocalizationProvider>
              </ReviewDateRow>
            </ReviewSection>

            <ReviewSection label={`FOTOS · ${selectedShots.length}`}>
              <Box sx={{ display: 'grid', gridTemplateColumns: `repeat(${Math.max(selectedShots.length, 1)}, 1fr)`, gap: 1 }}>
                {selectedShots.map(({ key, label, photo }) => (
                  <Box key={key}>
                    <Box sx={{ aspectRatio: '1', borderRadius: 2, overflow: 'hidden' }}>
                      <Box component="img" src={photo.preview} sx={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    </Box>
                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block', textAlign: 'center', mt: 0.5 }}>
                      {label}
                    </Typography>
                  </Box>
                ))}
              </Box>
              <Typography variant="caption" color="text.disabled" sx={{ display: 'block', textAlign: 'center', mt: 1 }}>
                {formatFileSize(totalSize)} en total
                {selectedPlantIds.size > 1 ? ` · compartido entre ${selectedPlantIds.size} plantas` : ''}
              </Typography>
            </ReviewSection>

            <ReviewSection label="DESCRIPCIÓN">
              <TextField
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                fullWidth
                multiline
                rows={3}
                placeholder="Ej: Primeras hojas, Crecimiento, Floración..."
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
              />
            </ReviewSection>
          </Box>
        )}
      </AnimatedStep>

      {/* Footer */}
      {step < stepsTotal - 1 ? (
        <WizardFooter
          label="Siguiente →"
          disabled={!canAdvance(step)}
          onClick={goNext}
          color={COLOR}
        />
      ) : (
        <WizardFooter
          label={`Subir ${selectedShots.length} foto${selectedShots.length !== 1 ? 's' : ''}`}
          disabled={!canSubmit}
          onClick={handleSubmit}
          color={COLOR}
        />
      )}
    </WizardShell>
  );
};

export default NewPhoto;
