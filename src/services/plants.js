import * as db from './database';
import { getDate, getTime, HARVESTED_STAGES, parseDate, toISODate } from '../utils';
import { getEstimatedDryWeight } from '../domain/plants/weights';

// === CRUD de plantas ===

export const addPlant = (data) => db.push('plants/active', data);

// `isArchived` decide si la planta vive en `active` o en `history`.
export const updatePlant = (plantId, data, { isArchived = false } = {}) => {
  const folder = isArchived ? 'history' : 'active';
  return db.update(`plants/${folder}/${plantId}`, data);
};

export const removePlant = (plantId, { isArchived = false } = {}) => {
  const folder = isArchived ? 'history' : 'active';
  return db.remove(`plants/${folder}/${plantId}`);
};

// === Actividades de planta ===

// Unificador: cualquier actividad de la planta se agrega como un push a su subcolección.
// `activityType` ∈ {'irrigations', 'prunings', 'insecticides', 'additives', 'transplants', 'logs', 'images'}
// Siempre se guarda `time` ("HH:mm") con el horario en que se registra la
// acción; no se permite editarlo desde los wizards.
export const addPlantActivity = (plantId, activityType, data) =>
  db.push(`plants/active/${plantId}/${activityType}`, { ...data, time: getTime() });

// Variante para varias plantas a la vez: una key por planta y un único
// bulkUpdate. Evita N round-trips y que un fallo deje el lote a medias.
export const addPlantActivities = (plantIds, activityType, data) => {
  const time = getTime();
  const updates = {};

  plantIds.forEach((plantId) => {
    const key = db.generateKey(`plants/active/${plantId}/${activityType}`);
    updates[`plants/active/${plantId}/${activityType}/${key}`] = { ...data, time };
  });

  return db.bulkUpdate(updates);
};

// Trasplante: actividad + nuevo volumen de maceta por planta, en un solo
// update atómico. `entries` permite que cada planta guarde su volumen previo.
export const addTransplantActivities = (entries, potVolume) => {
  const time = getTime();
  const updates = {};

  entries.forEach(({ plantId, data }) => {
    const key = db.generateKey(`plants/active/${plantId}/transplants`);
    updates[`plants/active/${plantId}/transplants/${key}`] = { ...data, time };
    updates[`plants/active/${plantId}/potVolume`] = potVolume;
  });

  return db.bulkUpdate(updates);
};

// Guarda logs de varias plantas en un solo update. Si `logKey` viene, actualiza
// ese log (mergeando el existente); si no, genera una key nueva.
export const savePlantLogs = (entries) => {
  if (!entries.length) return Promise.resolve();

  const time = getTime();
  const updates = {};

  entries.forEach(({ plantId, logKey, data, existing }) => {
    const key = logKey || db.generateKey(`plants/active/${plantId}/logs`);
    updates[`plants/active/${plantId}/logs/${key}`] = {
      ...(existing || {}),
      ...data,
      time,
    };
  });

  return db.bulkUpdate(updates);
};

// Variante idempotente para la cola de fotos: usa una key estable generada en
// el cliente, así un reintento pisa la misma actividad en vez de duplicarla.
export const setPlantActivity = (plantId, activityType, activityId, data) =>
  db.write(`plants/active/${plantId}/${activityType}/${activityId}`, data);

// === Pesajes de secado ===
// El peso húmedo se registra a diario en `pesajes/<YYYY-MM-DD>`: la fecha como
// key garantiza un único pesaje por día (volver a guardar la misma fecha lo
// reemplaza). El primer pesaje alimenta `pesoHumedo` y guarda `pesoSecoEstimado`
// (22% del inicial); los siguientes sólo suman avance a la barra. El peso seco
// es un cierre único de la planta y sólo se escribe cuando terminó el Secado.
const formatDisplayDate = (value) => {
  const date = value instanceof Date ? value : parseDate(value);
  if (!date || Number.isNaN(date.getTime())) return '';
  return `${String(date.getDate()).padStart(2, '0')}/${String(date.getMonth() + 1).padStart(2, '0')}/${date.getFullYear()}`;
};

export const savePlantWeighIn = (plantId, { tipo, peso, fecha, setInitialWet = false }) => {
  const weight = Number(peso);
  const date = formatDisplayDate(fecha);
  const dateKey = toISODate(fecha);
  if (!plantId || !date || !dateKey || !Number.isFinite(weight) || weight <= 0) {
    return Promise.reject(new Error('Pesaje inválido'));
  }

  const time = getTime();

  if (tipo !== 'seco') {
    const updates = {
      [`plants/active/${plantId}/pesajes/${dateKey}`]: {
        date,
        pesoHumedo: weight,
        time,
      },
    };
    if (setInitialWet) {
      updates[`plants/active/${plantId}/pesoHumedo`] = weight;
      updates[`plants/active/${plantId}/pesoSecoEstimado`] = getEstimatedDryWeight(weight);
    }
    return db.bulkUpdate(updates);
  }

  return db.bulkUpdate({
    [`plants/active/${plantId}/pesoSeco`]: weight,
    [`plants/active/${plantId}/pesoSecoFecha`]: date,
    [`plants/active/${plantId}/pesoSecoTime`]: time,
  });
};

// Varias plantas comparten la misma foto: una entrada idempotente por planta
// en un único update.
export const setPlantImageActivities = (entries) => {
  const updates = {};

  entries.forEach(({ plantId, activityId, data }) => {
    updates[`plants/active/${plantId}/images/${activityId}`] = data;
  });

  return db.bulkUpdate(updates);
};

// Actualización semanal de la foto de perfil. La primera toma del tipo que
// corresponde a la etapa (cercano en floración, lejano en el resto) que se sube
// en la semana (lunes a domingo) reemplaza la foto de perfil; si no hubo el
// lunes, queda pendiente hasta la próxima toma de ese tipo. `profilePhotoMeta`
// reserva la semana atómicamente y evita pisarla más de una vez (incluidas las
// elecciones manuales). Se usa un nodo chico para no transaccionar la planta
// entera con todo su historial.
export const maybeUpdateWeeklyProfilePhoto = async (plantId, { url, thumbUrl, key, weekKey }) => {
  const metaPath = `plants/active/${plantId}/profilePhotoMeta`;
  const result = await db.transaction(metaPath, (current) => {
    if (current?.weekKey === weekKey) return undefined;
    return { weekKey, key };
  });

  // Si la semana ya estaba reservada, solo continuamos si la reserva es de este
  // mismo intento (por ejemplo, falló el update de la foto y se está
  // reintentando). Si es de otro lote o de una elección manual, no la pisamos.
  if (!result.committed) {
    const current = result.snapshot.val();
    if (current?.weekKey !== weekKey || current?.key !== key) return;
  }

  await db.bulkUpdate({
    [`plants/active/${plantId}/profilePhotoUrl`]: url,
    [`plants/active/${plantId}/profilePhotoThumbUrl`]: thumbUrl || null,
    [`plants/active/${plantId}/profilePhotoKey`]: key,
  });
};

// Cambio atómico del volumen de maceta. Lo usa NewTransplant.
export const setPlantPotVolume = (plantId, newVolume) =>
  db.transaction(`plants/active/${plantId}`, (plantData) => {
    if (plantData) {
      plantData.potVolume = newVolume;
    }
    return plantData;
  });

// Mueve la planta de `active` a `history`. Agrega `inicioSecado` si no existía.
export const archivePlant = async (plantId, plantData) => {
  const dataToArchive = { ...plantData };
  delete dataToArchive.id;
  if (!dataToArchive.inicioSecado) {
    dataToArchive.inicioSecado = getDate();
  }

  // Escribir el histórico y borrar el activo en una sola operación: si algo
  // falla, la planta no queda duplicada en los dos nodos.
  await db.bulkUpdate({
    [`plants/history/${plantId}`]: dataToArchive,
    [`plants/active/${plantId}`]: null,
  });

  return plantId;
};

// Normalización para datos viejos: las plantas ya cosechadas que todavía tienen
// ambiente se sacan del ambiente. Corre al cargar la app y no hace nada si ya
// está todo limpio.
export const normalizeHarvestedAmbientes = (activePlants) => {
  const updates = {};
  Object.entries(activePlants || {}).forEach(([id, plant]) => {
    if (plant && HARVESTED_STAGES.includes(plant.etapa) && plant.ambienteId) {
      updates[`plants/active/${id}/ambienteId`] = null;
    }
  });
  if (Object.keys(updates).length === 0) return Promise.resolve();
  return db.bulkUpdate(updates);
};

// === Ambientes ===
// Solo guardan el número de ambiente y sus dimensiones (texto libre).
export const addAmbiente = (data) => db.push('plants/ambientes', data);

export const updateAmbiente = (ambienteId, data) => db.update(`plants/ambientes/${ambienteId}`, data);

export const removeAmbiente = (ambienteId) => db.remove(`plants/ambientes/${ambienteId}`);

// "Vaciar ambiente": desvincula sus plantas activas sin borrarlas. Quedan "Sin
// ambiente" para poder reasignarlas con el wizard de Cambiar ambiente, sin
// depender de que haya lugares libres.
export const clearAmbientePlants = (ambienteId, activePlants) => {
  const updates = {};

  Object.entries(activePlants || {}).forEach(([id, plant]) => {
    if (plant?.ambienteId === ambienteId) {
      updates[`plants/active/${id}/ambienteId`] = null;
    }
  });

  if (Object.keys(updates).length === 0) return Promise.resolve();
  return db.bulkUpdate(updates);
};

// === Nutrientes e insecticidas ===

export const addNutriente = (data) => db.push('plants/aditives/fertilizantes', data);
export const removeNutriente = (nutrientId) => db.remove(`plants/aditives/fertilizantes/${nutrientId}`);
export const addInsecticida = (data) => db.push('plants/aditives/insecticidas', data);

// Dosis de insecticidas (por aplicación/forma).
export const addAditiveDosis = (category, aditiveId, data) =>
  db.push(`plants/aditives/${category}/${aditiveId}/dosis`, data);

export const updateAditiveDosis = (category, aditiveId, dosisKey, data) =>
  db.update(`plants/aditives/${category}/${aditiveId}/dosis/${dosisKey}`, data);

export const removeAditiveDosis = (category, aditiveId, dosisKey) =>
  db.remove(`plants/aditives/${category}/${aditiveId}/dosis/${dosisKey}`);

// Orden manual de la biblioteca. `ids` es el orden final (primero → último) y
// define en qué orden aparecen los steps del wizard de Nueva Solución.
export const reorderNutrientes = (ids = []) => {
  if (!ids.length) return Promise.resolve();
  const updates = ids.reduce((acc, id, i) => {
    acc[`plants/aditives/fertilizantes/${id}/order`] = i;
    return acc;
  }, {});
  return db.bulkUpdate(updates);
};

// === Plan de nutrientes por etapa/semana (fuente de verdad de las dosis) ===
export const setPlanNutrient = (etapa, semana, nutrientId, mlPerL) =>
  db.update(`plants/plan/${etapa}/${semana}/nutrients/${nutrientId}`, { mlPerL });

export const removePlanNutrient = (etapa, semana, nutrientId) =>
  db.remove(`plants/plan/${etapa}/${semana}/nutrients/${nutrientId}`);

// Objetivos por semana (pH / EC / PPM). value <= 0 borra el campo.
export const setPlanParam = (etapa, semana, field, value) =>
  db.update(`plants/plan/${etapa}/${semana}`, { [field]: Number(value) > 0 ? Number(value) : null });
