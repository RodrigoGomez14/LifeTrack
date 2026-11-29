import create from 'zustand';
import { uploadPlantImage } from './storage';
import { maybeUpdateWeeklyProfilePhoto, setPlantImageActivities } from './plants';
import { getTime, getWeekStartKey, imageExtension } from '../utils';

// Cola de fotos en background. Vive fuera del wizard: el usuario puede volver
// al paso de plantas y seguir sacando fotos mientras estos lotes suben.
// Cada lote es una planta (o un grupo que comparte maceta) con sus tomas.
const MAX_ACTIVE_BATCHES = 2;
const DONE_VISIBLE_MS = 4000;

let batchSeed = 0;

const newBatchId = () => `${Date.now().toString(36)}-${(batchSeed++).toString(36)}`;
const safeKey = (value) => String(value).replace(/[^\w-]/g, '_');
const activityKeyFor = (batchId, shotKey, plantId) => safeKey(`${batchId}_${shotKey}_${plantId}`);

// Los nombres se generan una sola vez al encolar. Un reintento pisa el mismo
// archivo en Storage en vez de dejar copias huérfanas.
const buildShot = (shot, index, dateSlug, batchId) => {
  const baseName = `${dateSlug}_${shot.key}_${batchId}_${index}`.replace(/[^\w.-]/g, '_');
  return {
    key: shot.key,
    label: shot.label,
    photo: shot.photo,
    fullName: `${baseName}.${imageExtension(shot.photo.full)}`,
    thumbName: `${baseName}_thumb.${imageExtension(shot.photo.thumb)}`,
    status: 'pending',
  };
};

export const usePhotoUploadQueue = create((set) => ({
  batches: [],
  addBatch: (batch) => set((state) => ({ batches: [...state.batches, batch] })),
  patchBatch: (id, patch) => set((state) => ({
    batches: state.batches.map((batch) => (
      batch.id === id
        ? { ...batch, ...(typeof patch === 'function' ? patch(batch) : patch) }
        : batch
    )),
  })),
  removeBatch: (id) => set((state) => ({
    batches: state.batches.filter((batch) => batch.id !== id),
  })),
}));

const getBatch = (id) => usePhotoUploadQueue.getState().batches.find((batch) => batch.id === id);

const patchShot = (batchId, shotIndex, patch) => {
  usePhotoUploadQueue.getState().patchBatch(batchId, (batch) => ({
    shots: batch.shots.map((shot, index) => (
      index === shotIndex ? { ...shot, ...patch } : shot
    )),
  }));
};

const markProgress = (batchId) => {
  const batch = getBatch(batchId);
  if (!batch) return;
  const completed = batch.shots.filter((shot) => shot.status === 'done').length;
  usePhotoUploadQueue.getState().patchBatch(batchId, { completed });
};

const uploadShot = async (batch, shot, shotIndex) => {
  const { plantIds } = batch;
  if (!plantIds.length) throw new Error('Sin plantas');

  const [full, thumb] = await Promise.all([
    uploadPlantImage(shot.photo.full, plantIds[0], shot.fullName),
    uploadPlantImage(shot.photo.thumb, plantIds[0], shot.thumbName),
  ]);

  // La key de cada actividad es estable (batch + toma + planta): reintentar
  // sobrescribe la misma entrada y no duplica fotos en el timeline. Todas las
  // plantas del lote se guardan en un único update atómico.
  await setPlantImageActivities(plantIds.map((plantId) => ({
    plantId,
    activityId: activityKeyFor(batch.id, shot.key, plantId),
    data: {
      date: batch.date,
      url: full.downloadURL,
      thumbUrl: thumb.downloadURL,
      description: batch.description || null,
      shotType: shot.label,
      timestamp: batch.createdAt + shotIndex,
      storagePath: full.storagePath,
      thumbPath: thumb.storagePath,
      time: batch.time,
    },
  })));

  // La toma de perfil depende de la etapa de cada planta: cercano en floración,
  // lejano en el resto. La primera toma de ese tipo que se sube en la semana
  // actualiza el perfil, aunque no sea lunes.
  const weekKey = getWeekStartKey();
  await Promise.all(plantIds.map((plantId) => {
    const profileShotKey = batch.profileShotByPlant?.[plantId];
    // Sin mapping no se actualiza el perfil: el fallback a 'lejano' podía
    // pisar la foto de una planta en floración con la toma equivocada.
    if (!profileShotKey || shot.key !== profileShotKey) return undefined;
    return maybeUpdateWeeklyProfilePhoto(plantId, {
      url: full.downloadURL,
      thumbUrl: thumb.downloadURL,
      key: activityKeyFor(batch.id, shot.key, plantId),
      weekKey,
    });
  }));
};

const runBatch = async (batchId) => {
  const store = usePhotoUploadQueue.getState();
  const batch = getBatch(batchId);
  if (!batch) return;

  store.patchBatch(batchId, { status: 'uploading', error: null });
  let hasErrors = false;

  for (let index = 0; index < batch.shots.length; index += 1) {
    const shot = batch.shots[index];
    if (shot.status === 'done') continue;

    patchShot(batchId, index, { status: 'uploading' });
    try {
      await uploadShot(batch, shot, index);
      patchShot(batchId, index, { status: 'done' });
      markProgress(batchId);
    } catch {
      hasErrors = true;
      patchShot(batchId, index, { status: 'error' });
    }
  }

  // El lote pudo descartarse mientras subía.
  if (!getBatch(batchId)) return;

  if (hasErrors) {
    usePhotoUploadQueue.getState().patchBatch(batchId, {
      status: 'error',
      error: 'No se pudieron subir todas las fotos',
    });
  } else {
    usePhotoUploadQueue.getState().patchBatch(batchId, { status: 'done' });
    setTimeout(() => {
      usePhotoUploadQueue.getState().removeBatch(batchId);
    }, DONE_VISIBLE_MS);
  }

  pump();
};

const pump = () => {
  const state = usePhotoUploadQueue.getState();
  const active = state.batches.filter((batch) => batch.status === 'uploading').length;
  if (active >= MAX_ACTIVE_BATCHES) return;

  const next = state.batches.find((batch) => batch.status === 'queued');
  if (!next) return;

  runBatch(next.id);
  pump();
};

export const enqueuePhotoUpload = ({ plantIds, profileShotByPlant, date, description, shots }) => {
  const id = newBatchId();
  const dateSlug = date.replace(/\//g, '-');
  const batch = {
    id,
    plantIds,
    profileShotByPlant: profileShotByPlant || {},
    date,
    description,
    time: getTime(),
    createdAt: Date.now(),
    shots: (shots || []).map((shot, index) => buildShot(shot, index, dateSlug, id)),
    status: 'queued',
    completed: 0,
    error: null,
  };

  usePhotoUploadQueue.getState().addBatch(batch);
  pump();
  return id;
};

export const retryFailedUploads = () => {
  const failed = usePhotoUploadQueue.getState().batches.filter((batch) => batch.status === 'error');
  if (!failed.length) return;

  const { patchBatch } = usePhotoUploadQueue.getState();
  failed.forEach((batch) => patchBatch(batch.id, { status: 'queued', error: null }));
  pump();
};

export const dismissFailedUploads = () => {
  const { batches, removeBatch } = usePhotoUploadQueue.getState();
  batches
    .filter((batch) => batch.status === 'error')
    .forEach((batch) => removeBatch(batch.id));
};
