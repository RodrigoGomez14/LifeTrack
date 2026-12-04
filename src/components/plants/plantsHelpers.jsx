import React from 'react';
import SpaIcon from '@mui/icons-material/Spa';
import GrassIcon from '@mui/icons-material/Grass';
import LocalFloristIcon from '@mui/icons-material/LocalFlorist';
import ParkIcon from '@mui/icons-material/Park';
import ForestIcon from '@mui/icons-material/Forest';
import WavesIcon from '@mui/icons-material/Waves';
import { HARVESTED_STAGES, parseDate } from '../../utils';
import { DRY_WEIGHT_RATIO, getEstimatedDryWeight } from '../../domain/plants/weights';

export const STAGES_ORDER = ['Germinacion', 'Vegetativo', 'Floracion', 'Lavado de Raices', 'Secado', 'Curado'];

// Color de identidad por ambiente. El orden de los ambientes define la
// paleta, así el jardín y /ambientes muestran el mismo color para cada uno.
export function buildAmbienteColorMap(theme, ambientes) {
  const palette = [
    theme.palette.primary.main,
    theme.palette.secondary.main,
    theme.palette.info.main,
    theme.palette.warning.main,
    theme.palette.success.main,
  ];
  const colors = {};
  (ambientes || []).forEach((ambiente, index) => {
    colors[ambiente.id] = palette[index % palette.length];
  });
  return colors;
}

export const STAGE_PALETTE = {
  Germinacion: '#8e24aa',
  Vegetativo: '#43a047',
  Floracion: '#e53935',
  'Lavado de Raices': '#00acc1',
  Secado: '#fb8c00',
  Curado: '#546e7a',
};

// Tomas del wizard de fotos. En germinación sólo se registran las raíces; en
// vegetativo se suma el plano general; desde floración en adelante, el cercano.
export const PHOTO_SHOTS = [
  { key: 'lejano', label: 'Lejano' },
  { key: 'cercano', label: 'Cercano' },
  { key: 'raices', label: 'Raíces' },
];

// Nivel de tomas por etapa: 0 = sólo raíces, 1 = lejano + raíces,
// 2 = set completo. `Enfrascado` es una etapa legacy que equivale a Curado.
const PHOTO_SHOT_LEVELS = {
  Germinacion: 0,
  Vegetativo: 1,
  Floracion: 2,
  'Lavado de Raices': 2,
  Secado: 2,
  Curado: 2,
  Enfrascado: 2,
};

// Si la etapa no está definida se conserva el set completo para no perder
// tomas en datos viejos.
const FULL_PHOTO_SHOT_LEVEL = 2;

const getPhotoShotLevel = (stage) => (
  stage ? PHOTO_SHOT_LEVELS[stage] ?? FULL_PHOTO_SHOT_LEVEL : FULL_PHOTO_SHOT_LEVEL
);

const shotsForLevel = (level) => {
  if (level === 0) return PHOTO_SHOTS.filter((shot) => shot.key === 'raices');
  if (level === 1) return PHOTO_SHOTS.filter((shot) => shot.key !== 'cercano');
  return PHOTO_SHOTS;
};

export function getPhotoShotsForStage(stage) {
  return shotsForLevel(getPhotoShotLevel(stage));
}

// En una carga compartida se usa el set más completo de las plantas elegidas:
// alcanza con que una necesite una toma para pedirla, y ninguna queda sin la
// suya.
export function getPhotoShotsForPlants(plants) {
  const list = plants || [];
  if (list.length === 0) return PHOTO_SHOTS;
  const level = Math.max(...list.map((plant) => getPhotoShotLevel(plant?.etapa)));
  return shotsForLevel(level);
}

// Toma que alimenta la foto de perfil. En floración manda el plano cercano
// (las flores); en el resto del ciclo, el plano general (lejano) mantiene el
// perfil comparable semana a semana.
export function getProfilePhotoShot(plant) {
  const key = plant?.etapa === 'Floracion' ? 'cercano' : 'lejano';
  return PHOTO_SHOTS.find((shot) => shot.key === key);
}

export const getProfilePhotoShotKey = (plant) => getProfilePhotoShot(plant).key;

// Las fotos viejas guardan `shotType` con el label ("Lejano"/"Cercano").
export function isProfilePhotoImage(plant, image) {
  return String(image?.shotType || '').toLowerCase() === getProfilePhotoShotKey(plant);
}

// Fecha de la foto que está puesta como perfil. La key apunta a la actividad
// de imagen (automática o elegida a mano); si falta, se busca por URL para
// datos viejos. Devuelve '' si no se puede resolver.
export function getProfilePhotoDate(plant) {
  const images = plant?.images || {};
  const key = plant?.profilePhotoKey;
  const byKey = key ? images[key]?.date : '';
  if (byKey) return byKey;

  const url = plant?.profilePhotoUrl;
  if (!url) return '';
  return Object.values(images).find((image) => (
    image?.url === url || image?.dataUrl === url
  ))?.date || '';
}

// Convierte "DD/MM/YYYY" a timestamp UTC (mediodía para evitar offsets de zona horaria).
export function parseDateToTimestamp(dateStr) {
  if (!dateStr) return null;
  const [d, m, y] = dateStr.split('/').map(Number);
  if (!d || !m || !y) return null;
  return Date.UTC(y, m - 1, d, 12, 0, 0);
}

// "HH:mm" → minutos desde las 00:00. Null si no es una hora válida.
export function parseTimeToMinutes(timeStr) {
  if (!timeStr) return null;
  const [h, m] = String(timeStr).split(':').map(Number);
  if (!Number.isInteger(h) || h < 0 || h > 23) return null;
  const minutes = Number.isInteger(m) && m >= 0 && m <= 59 ? m : 0;
  return h * 60 + minutes;
}

// Ordena eventos de un mismo día por hora. Los que no tienen hora quedan
// primero (00:00) para no alterar el orden de los datos viejos.
export function compareEventsByDateTime(a, b) {
  const dateA = parseDateToTimestamp(a?.date);
  const dateB = parseDateToTimestamp(b?.date);
  if (dateA !== dateB) return (dateA || 0) - (dateB || 0);
  const timeA = parseTimeToMinutes(a?.data?.time ?? a?.time);
  const timeB = parseTimeToMinutes(b?.data?.time ?? b?.time);
  return (timeA ?? -1) - (timeB ?? -1);
}

// Normaliza "D/M/YYYY" → "DD/MM/YYYY" para comparaciones exactas.
export function normalizeDate(dateStr) {
  if (!dateStr) return '';
  const parts = dateStr.split('/');
  if (parts.length !== 3) return dateStr;
  return `${parts[0].padStart(2, '0')}/${parts[1].padStart(2, '0')}/${parts[2]}`;
}

// Fotos de un día en los tres slots fijos de la grilla (Lejano/Cercano/Raíces).
// Las fotos viejas sin `shotType` completan los huecos en orden.
export function getDayPhotoSlots(images, dateKey) {
  const key = normalizeDate(dateKey);
  if (!key) return PHOTO_SHOTS.map(() => null);
  const photos = Object.values(images || {}).filter((image) => {
    if (!image?.url && !image?.thumbUrl && !image?.dataUrl) return false;
    return normalizeDate(image.date) === key;
  });
  const slots = PHOTO_SHOTS.map(
    (shot) => photos.find((image) => image.shotType === shot.label) || null
  );
  photos
    .filter((image) => !PHOTO_SHOTS.some((shot) => shot.label === image.shotType))
    .forEach((image) => {
      const empty = slots.indexOf(null);
      if (empty !== -1) slots[empty] = image;
    });
  return slots;
}

// Rango de timestamps del día local. Se usa para saber si una foto se subió
// hoy, sin importar la fecha que tenga asignada la toma.
const getTodayBounds = (now = new Date()) => {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  const end = new Date(now);
  end.setHours(23, 59, 59, 999);
  return [start.getTime(), end.getTime()];
};

const isPhotoUploadedToday = (image, startMs, endMs) => {
  if (!image?.url && !image?.thumbUrl && !image?.dataUrl) return false;
  const timestamp = Number(image?.timestamp);
  return Number.isFinite(timestamp) && timestamp >= startMs && timestamp <= endMs;
};

// Ids de plantas que ya completaron la carga de fotos de hoy. Se mira el
// `timestamp` del lote (momento de subida), no la fecha de la foto: así una
// carga con fecha retroactiva también bloquea el flujo hasta el día siguiente.
// El wizard de fotos las deshabilita para no volver a subir el mismo set y
// duplicar/pisar el historial de esa planta.
export function getPlantIdsWithPhotosUploadedToday(plants, now = new Date()) {
  const [startMs, endMs] = getTodayBounds(now);

  return new Set(
    (plants || [])
      .filter((plant) => {
        const uploadedToday = Object.values(plant?.images || {}).filter(
          (image) => isPhotoUploadedToday(image, startMs, endMs)
        );
        return getPhotoShotsForStage(plant?.etapa).every((shot) => (
          uploadedToday.some((image) => image.shotType === shot.label)
        ));
      })
      .map((plant) => plant.id)
  );
}

// Ids de plantas con al menos una foto subida hoy (completen o no el set de la
// etapa). El wizard de fotos lo usa para distinguir el arranque del loop de un
// ambiente (todavía nadie cargó nada) de una reentrada a mitad del recorrido.
export function getPlantIdsWithAnyPhotoToday(plants, now = new Date()) {
  const [startMs, endMs] = getTodayBounds(now);

  return new Set(
    (plants || [])
      .filter((plant) => Object.values(plant?.images || {}).some(
        (image) => isPhotoUploadedToday(image, startMs, endMs)
      ))
      .map((plant) => plant.id)
  );
}

// Convierte "DD/MM/YYYY" a "Lunes, 5 de mayo de 2026" (capitalizada).
export function convertToDetailedDate(dateString) {
  if (!dateString) return '';
  const parts = dateString.split('/');
  if (parts.length !== 3) return dateString;

  const day = parseInt(parts[0], 10);
  const month = parseInt(parts[1], 10) - 1;
  const year = parseInt(parts[2], 10);
  const date = new Date(year, month, day);

  const formatStr = date.toLocaleDateString('es-ES', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
  return formatStr.charAt(0).toUpperCase() + formatStr.slice(1);
}

// Día abreviado con año reducido: "06/11/2026" -> "Vie 06/11/26".
const DAYS_SHORT_ES = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

export function formatDayLabel(dateString) {
  if (!dateString) return '';
  const parts = String(dateString).split('/');
  if (parts.length !== 3) return dateString;

  const day = parseInt(parts[0], 10);
  const month = parseInt(parts[1], 10);
  const year = parseInt(parts[2], 10);
  const date = new Date(year, month - 1, day, 12);

  if (Number.isNaN(date.getTime())) return dateString;

  const dd = String(day).padStart(2, '0');
  const mm = String(month).padStart(2, '0');
  const yy = String(year).slice(-2);
  return `${DAYS_SHORT_ES[date.getDay()]} ${dd}/${mm}/${yy}`;
}

// Mes en formato "Mayo 2026" (capitalizado). Se usa en el header del calendario.
export function formatMonthDisplay(date) {
  return date
    .toLocaleString('es-ES', { month: 'long', year: 'numeric' })
    .replace(/^\w/, (c) => c.toUpperCase());
}

// Diferencia en dias entre dos fechas DD/MM/YYYY. Si endDateStr no se pasa, usa hoy.
// Dia 1 = primer dia, semana 1 = dias 1-7, semana 2 = dias 8-14, etc.
export function calculateDaysBetween(startDateStr, endDateStr = null) {
  if (!startDateStr) return null;
  const startParts = startDateStr.split('/');
  if (startParts.length !== 3) return null;
  const startDate = new Date(
    parseInt(startParts[2], 10),
    parseInt(startParts[1], 10) - 1,
    parseInt(startParts[0], 10)
  );

  let endDate;
  if (endDateStr) {
    const endParts = endDateStr.split('/');
    if (endParts.length === 3) {
      endDate = new Date(
        parseInt(endParts[2], 10),
        parseInt(endParts[1], 10) - 1,
        parseInt(endParts[0], 10)
      );
    } else {
      endDate = new Date();
    }
  } else {
    endDate = new Date();
  }

  if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) return null;
  const diffTime = Math.abs(endDate - startDate);
  const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
  return diffDays + 1;
}

// Días que la planta pasó (o lleva) en una etapa específica.
export function calculateDaysInStage(plant, stageName) {
  if (!plant) return null;
  if (stageName === 'Germinacion' && plant.birthDate) {
    if (plant.inicioVegetativo) {
      return calculateDaysBetween(plant.birthDate, plant.inicioVegetativo);
    }
    return calculateDaysBetween(plant.birthDate);
  }
  if (stageName === 'Vegetativo' && plant.inicioVegetativo) {
    if (plant.inicioFloracion) {
      return calculateDaysBetween(plant.inicioVegetativo, plant.inicioFloracion);
    }
    if (plant.etapa === 'Vegetativo') {
      return calculateDaysBetween(plant.inicioVegetativo);
    }
  }
  if (stageName === 'Floracion' && plant.inicioFloracion) {
    if (plant.inicioLavado) {
      return calculateDaysBetween(plant.inicioFloracion, plant.inicioLavado);
    }
    return calculateDaysBetween(plant.inicioFloracion);
  }
  if (stageName === 'Lavado de Raices' && plant.inicioLavado) {
    if (plant.inicioSecado) {
      return calculateDaysBetween(plant.inicioLavado, plant.inicioSecado);
    }
    if (plant.etapa === 'Lavado de Raices') {
      return calculateDaysBetween(plant.inicioLavado);
    }
  }
  if (stageName === 'Secado' && plant.inicioSecado) {
    if (plant.finalSecado) {
      return calculateDaysBetween(plant.inicioSecado, plant.finalSecado);
    }
    if (plant.etapa === 'Secado') {
      return calculateDaysBetween(plant.inicioSecado);
    }
  }
  if (stageName === 'Curado') {
    const inicio = plant.inicioCurado || plant.inicioEnfrascado;
    if (inicio) {
      return calculateDaysBetween(inicio);
    }
  }
  return null;
}

// Devuelve startDate, endDate, duration, isActive, isCompleted, hasStarted para la etapa.
export function getStageInfo(plant, stageName) {
  let startDate = null;
  let endDate = null;
  let isActive = false;
  let isCompleted = false;

  switch (stageName) {
    case 'Germinacion':
      startDate = plant.birthDate;
      endDate = plant.inicioVegetativo;
      isActive = plant.etapa === 'Germinacion';
      isCompleted = !!plant.inicioVegetativo;
      break;
    case 'Vegetativo':
      startDate = plant.inicioVegetativo;
      endDate = plant.inicioFloracion;
      isActive = plant.etapa === 'Vegetativo';
      isCompleted = !!plant.inicioFloracion;
      break;
    case 'Floracion':
      startDate = plant.inicioFloracion;
      endDate = plant.inicioLavado;
      isActive = plant.etapa === 'Floracion';
      isCompleted = !!plant.inicioLavado;
      break;
    case 'Lavado de Raices':
      startDate = plant.inicioLavado;
      endDate = plant.inicioSecado;
      isActive = plant.etapa === 'Lavado de Raices';
      isCompleted = !!plant.inicioSecado;
      break;
    case 'Secado':
      startDate = plant.inicioSecado;
      endDate = plant.finalSecado;
      isActive = plant.etapa === 'Secado';
      isCompleted = !!plant.finalSecado;
      break;
    case 'Curado':
      startDate = plant.finalSecado || plant.inicioCurado || plant.inicioEnfrascado;
      endDate = null;
      isActive = plant.etapa === 'Curado' || plant.etapa === 'Enfrascado';
      isCompleted = plant.etapa === 'Curado' || plant.etapa === 'Enfrascado';
      break;
    default:
      break;
  }

  const duration = startDate ? calculateDaysInStage(plant, stageName) : null;
  return { startDate, endDate, duration, isActive, isCompleted, hasStarted: !!startDate };
}

const DAY_MS = 24 * 60 * 60 * 1000;

// Semanas máximas del cronograma de nutrientes para cada etapa. El resto de
// las etapas no tiene plan semanal: la semana siempre es 1.
const STAGE_MAX_WEEKS = { Vegetativo: 4, Floracion: 9 };

const STAGE_START_FIELDS = {
  Germinacion: ['inicioGerminacion', 'birthDate'],
  Vegetativo: ['inicioVegetativo'],
  Floracion: ['inicioFloracion'],
  'Lavado de Raices': ['inicioLavado'],
  Secado: ['inicioSecado'],
  Curado: ['inicioCurado', 'inicioEnfrascado'],
};

const STAGE_END_FIELDS = {
  Germinacion: 'inicioVegetativo',
  Vegetativo: 'inicioFloracion',
  Floracion: 'inicioLavado',
  'Lavado de Raices': 'inicioSecado',
  Secado: 'inicioCurado',
  Curado: null,
};

const STAGE_DAY_ORDER = ['Germinacion', 'Vegetativo', 'Floracion', 'Lavado de Raices', 'Secado', 'Curado'];

// Etapa + semana del cultivo a partir de la fecha de inicio de la etapa. Es la
// misma cuenta que usa Nueva Solución para elegir las dosis del cronograma.
export function getStageWeekInfo(plant, now = new Date()) {
  if (!plant) return null;
  const etapa = plant.etapa || '';
  const fields = STAGE_START_FIELDS[etapa] || [];
  const rawStart = fields.map((field) => plant[field]).find(Boolean) || null;
  const startDate = parseDate(rawStart);

  if (!['Vegetativo', 'Floracion'].includes(etapa)) {
    return { etapa, week: 1, startDate, daysIn: 0 };
  }

  const startTs = parseDateToTimestamp(rawStart);
  if (startTs == null) return { etapa, week: 0, startDate: null, daysIn: 0 };

  const todayTs = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate(), 12, 0, 0);
  const daysIn = Math.floor((todayTs - startTs) / DAY_MS) + 1;
  const rawWeek = Math.ceil(daysIn / 7);
  return {
    etapa,
    week: Math.min(rawWeek, STAGE_MAX_WEEKS[etapa]),
    startDate,
    daysIn,
  };
}

// Dosis planificada de un nutriente en una etapa/semana del cronograma.
export function getPlannedDose(plan, etapa, week, nutrientId) {
  if (!etapa || !week || !nutrientId) return 0;
  return Number(plan?.[etapa]?.[week]?.nutrients?.[nutrientId]?.mlPerL) || 0;
}

// Nutrientes foliares con dosis cargada para la etapa/semana indicada. Son los
// que corresponden aplicar por aspersión esa semana, fuera de la solución.
export function getFoliarNutrientsForWeek(nutrients = [], plan, etapa, week) {
  if (!etapa || !week) return [];
  return (nutrients || [])
    .filter((nutrient) => nutrient?.foliar)
    .map((nutrient) => {
      const suggestion = getPlannedDose(plan, etapa, week, nutrient.id);
      return suggestion > 0 ? { ...nutrient, suggestion } : null;
    })
    .filter(Boolean);
}

// Etapa y semana de una fecha concreta del historial de la planta (no la
// etapa actual). Devuelve también el rango de esa semana para el check de
// aplicaciones.
export function getStageWeekForDay(plant, day) {
  if (!plant || !day) return null;
  const selectedTs = Date.UTC(day.getFullYear(), day.getMonth(), day.getDate(), 12, 0, 0);

  for (const etapa of STAGE_DAY_ORDER) {
    const startField = (STAGE_START_FIELDS[etapa] || []).find((field) => plant[field]);
    const startTs = parseDateToTimestamp(plant[startField]);
    if (startTs == null || selectedTs < startTs) continue;

    const endTs = parseDateToTimestamp(plant[STAGE_END_FIELDS[etapa]]);
    if (endTs == null || selectedTs < endTs) {
      const daysIn = Math.round((selectedTs - startTs) / DAY_MS) + 1;
      const week = Math.max(1, Math.ceil(daysIn / 7));
      const weekStartTs = startTs + (week - 1) * 7 * DAY_MS;
      return {
        etapa,
        week,
        daysIn,
        weekStartTs,
        weekEndTs: Math.min(weekStartTs + 7 * DAY_MS, endTs ?? Infinity),
      };
    }
  }

  return null;
}

// Foliares que tocan en el día seleccionado, con el rango de la semana para
// poder verificar si ya se aplicaron.
export function getFoliarDueForDay(plant, foliarNutrients = [], plan, day) {
  const weekInfo = getStageWeekForDay(plant, day);
  if (!weekInfo) return { weekInfo: null, due: [] };
  return {
    weekInfo,
    due: getFoliarNutrientsForWeek(foliarNutrients, plan, weekInfo.etapa, weekInfo.week),
  };
}

// true si la planta tiene una aplicación del aditivo dentro de la semana
// indicada. La aplicación se guarda en `additives` con fecha "DD/MM/YYYY".
export function isFoliarAppliedInWeek(plant, additiveId, weekInfo) {
  if (!plant?.additives || !additiveId || !weekInfo) return false;
  return Object.values(plant.additives).some((activity) => {
    const ts = parseDateToTimestamp(activity?.date);
    if (ts == null || ts < weekInfo.weekStartTs || ts >= weekInfo.weekEndTs) return false;
    const applied = activity?.aditives || activity?.additives || [];
    return applied.some((entry) => entry?.id === additiveId);
  });
}

// Texto corto para el chip cuando la aplicación ya está hecha.
export function getFoliarAppliedLabel(nutrients = []) {
  const names = (nutrients || []).map((nutrient) => nutrient?.name).filter(Boolean);
  if (names.length === 0) return 'Foliar aplicado';
  if (names.length === 1) return `${names[0]} aplicado`;
  if (names.length === 2) return `${names[0]} y ${names[1]} aplicados`;
  return `${names[0]}, ${names[1]} +${names.length - 2} aplicados`;
}

// Texto corto para el chip de recordatorio: "Aplicar K9 foliar".
export function getFoliarReminderLabel(dueNutrients = []) {
  const names = (dueNutrients || []).map((nutrient) => nutrient?.name).filter(Boolean);
  if (names.length === 0) return '';
  if (names.length === 1) return `Aplicar ${names[0]} foliar`;
  if (names.length === 2) return `Aplicar ${names[0]} y ${names[1]} foliar`;
  return `Aplicar ${names[0]}, ${names[1]} +${names.length - 2} foliar`;
}

// Porcentaje de una etapa completado a la fecha seleccionada. El día de inicio
// cuenta como día 1; si la etapa ya terminó, el 100% llega con su fecha de fin.
// Cuando sigue en curso (sin fecha de fin), "hoy" es el 100%: así los días
// pasados muestran el avance real y navegar al futuro nunca supera la barra.
// `startOffsetDays` corre el inicio (Secado empieza al día siguiente de la
// cosecha) y `includeEndDay` hace que la fecha de fin cuente dentro de la etapa
// (Lavado de Raices incluye el día de cosecha).
export function getStageProgress(
  startDateStr,
  endDateStr,
  selectedDay,
  now = new Date(),
  { startOffsetDays = 0, includeEndDay = false } = {}
) {
  const rawStartTs = parseDateToTimestamp(startDateStr);
  if (rawStartTs == null || !selectedDay) {
    return { percentage: 0, dayNumber: 0, totalDays: null, started: false };
  }
  const startTs = rawStartTs + startOffsetDays * DAY_MS;

  const selectedTs = Date.UTC(
    selectedDay.getFullYear(),
    selectedDay.getMonth(),
    selectedDay.getDate(),
    12,
    0,
    0
  );
  if (selectedTs < startTs) {
    return { percentage: 0, dayNumber: 0, totalDays: null, started: false };
  }

  const endTs = parseDateToTimestamp(endDateStr);
  const todayTs = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate(), 12, 0, 0);
  const referenceTs = endTs != null ? endTs : todayTs;
  const elapsedToReference = Math.round((referenceTs - startTs) / DAY_MS);
  // La fecha de fin es el primer día de la etapa siguiente: no cuenta como día
  // de esta salvo que includeEndDay lo pida. Para una etapa en curso, "hoy" sí
  // es un día vivido de la etapa.
  const totalDays = Math.max(
    1,
    endTs != null ? elapsedToReference + (includeEndDay ? 1 : 0) : elapsedToReference + 1
  );
  const dayNumber = Math.max(1, Math.round((selectedTs - startTs) / DAY_MS) + 1);
  const percentage = Math.min(100, (dayNumber * 100) / totalDays);

  return { percentage, dayNumber, totalDays, started: true };
}

// Días de una etapa para el texto de la barra de vida. La Floración sigue
// técnicamente en curso durante el Lavado de Raíces, así que su contador
// avanza hasta la cosecha (inicio de Secado) y, si el Lavado sigue abierto,
// hasta el día seleccionado. El día de cosecha cuenta como último día de
// Floración y de Lavado; Secado empieza a contar al día siguiente.
export function getStageCounterDays(plant, stageName, startDateStr, endDateStr, selectedDay) {
  const rawStartTs = parseDateToTimestamp(startDateStr);
  if (rawStartTs == null || !selectedDay) return null;
  const startTs = rawStartTs + (stageName === 'Secado' ? DAY_MS : 0);

  const selectedTs = Date.UTC(
    selectedDay.getFullYear(),
    selectedDay.getMonth(),
    selectedDay.getDate(),
    12,
    0,
    0
  );
  if (selectedTs < startTs) return null;

  const counterEndStr = stageName === 'Floracion' && plant?.inicioLavado
    ? (plant.inicioSecado || null)
    : endDateStr;
  const counterEndTs = parseDateToTimestamp(counterEndStr);
  // En Floración y Lavado el día de cosecha sigue contando como propio. En el
  // resto, la fecha de fin es el primer día de la etapa siguiente y no cuenta.
  const countsEndDay = stageName === 'Floracion' || stageName === 'Lavado de Raices';
  const stopTs = counterEndTs != null
    ? Math.min(selectedTs, counterEndTs - (countsEndDay ? 0 : DAY_MS))
    : selectedTs;
  return Math.max(1, Math.round((stopTs - startTs) / DAY_MS) + 1);
}

// Devuelve el icono apropiado para una etapa (componente React).
export function getStageIcon(stage, fontSize = 'small') {
  switch (stage) {
    case 'Germinacion':
      return <SpaIcon fontSize={fontSize} />;
    case 'Vegetativo':
      return <GrassIcon fontSize={fontSize} />;
    case 'Floracion':
      return <LocalFloristIcon fontSize={fontSize} />;
    case 'Lavado de Raices':
      return <WavesIcon fontSize={fontSize} />;
    case 'Secado':
      return <ParkIcon fontSize={fontSize} />;
    case 'Curado':
      return <ForestIcon fontSize={fontSize} />;
    default:
      return <ForestIcon fontSize={fontSize} />;
  }
}

// Mapping etapa actual → siguiente etapa + campo de fecha asociado.
// Devuelve { newStage, dateField } o null si ya está en Curado (terminal).
export function getNextStage(currentStage) {
  const etapa = currentStage === 'Enfrascado' ? 'Curado' : currentStage;
  switch (etapa) {
    case 'Germinacion':
      return { newStage: 'Vegetativo', dateField: 'inicioVegetativo' };
    case 'Vegetativo':
      return { newStage: 'Floracion', dateField: 'inicioFloracion' };
    case 'Floracion':
      return { newStage: 'Lavado de Raices', dateField: 'inicioLavado' };
    case 'Lavado de Raices':
      return { newStage: 'Secado', dateField: 'inicioSecado' };
    case 'Secado':
      return { newStage: 'Curado', dateField: 'inicioCurado' };
    default:
      return null;
  }
}

// Etiqueta de la acción principal de etapa según la etapa actual. En Lavado
// de Raices la acción es cosechar; en Curado ya no hay etapa siguiente, así
// que la acción pasa a ser archivar la planta.
export function getStageActionLabel(currentStage) {
  switch (currentStage) {
    case 'Germinacion':
      return 'Iniciar vegetativo';
    case 'Vegetativo':
      return 'Iniciar floracion';
    case 'Floracion':
      return 'Iniciar Lavado';
    case 'Lavado de Raices':
      return 'Cosechar';
    case 'Secado':
      return 'Iniciar curado';
    case 'Curado':
    case 'Enfrascado':
      return 'Enviar al archivo';
    default:
      return 'Sig. Etapa';
  }
}

// `true` cuando la acción principal de etapa ya no es avanzar sino archivar.
export function isArchiveStageAction(currentStage) {
  return currentStage === 'Curado' || currentStage === 'Enfrascado';
}

// Arma el update de un cambio de etapa. Al entrar en una etapa de cosecha
// (Secado/Curado/Enfrascado) se saca la planta del ambiente: ya no ocupa lugar.
// `time` ("HH:mm") se guarda en un campo paralelo (<dateField>Time) para que el
// timeline pueda ubicar el cambio dentro del día.
export function buildStageChange(currentStage, next, date, time) {
  if (!next) return null;
  const { newStage, dateField } = next;
  const data = { etapa: newStage, [dateField]: date };
  if (time) data[`${dateField}Time`] = time;
  if (currentStage === 'Secado' && newStage === 'Curado') {
    data.finalSecado = date;
    if (time) data.finalSecadoTime = time;
  }
  if (isHarvestedPlant({ etapa: newStage })) data.ambienteId = null;
  return data;
}

// Timeline unificado de todos los eventos de la planta.
// Devuelve array ordenado cronológicamente:
// [{ date, type, label, color, data, _id }]
const SUBCOLLECTION_META = [
  { key: 'irrigations', type: 'irrigation', color: '#2196F3', label: 'Riego' },
  { key: 'prunings', type: 'pruning', color: '#4CAF50', label: 'Poda' },
  { key: 'insecticides', type: 'insecticide', color: '#FF5722', label: 'Insecticida' },
  { key: 'additives', type: 'additive', color: '#7CB342', label: 'Aditivo foliar' },
  { key: 'transplants', type: 'transplant', color: '#9C27B0', label: 'Transplante' },
  { key: 'images', type: 'image', color: '#FF9800', label: 'Foto' },
  { key: 'logs', type: 'log', color: '#607D8B', label: 'Log' },
  { key: 'pesajes', type: 'weighIn', color: '#0288D1', label: 'Peso húmedo' },
];

const STAGE_CHANGE_META = [
  { field: 'inicioVegetativo', timeField: 'inicioVegetativoTime', stage: 'Vegetativo' },
  { field: 'inicioFloracion', timeField: 'inicioFloracionTime', stage: 'Floracion' },
  { field: 'inicioLavado', timeField: 'inicioLavadoTime', stage: 'Lavado de Raices' },
  { field: 'inicioSecado', timeField: 'inicioSecadoTime', stage: 'Secado' },
  { field: 'inicioCurado', timeField: 'inicioCuradoTime', stage: 'Curado' },
  { field: 'inicioEnfrascado', timeField: 'inicioEnfrascadoTime', stage: 'Curado' },
];

export function getPlantTimeline(plant) {
  if (!plant) return [];
  const events = [];

  if (plant.birthDate) {
    events.push({
      date: normalizeDate(plant.birthDate),
      type: 'birth',
      label: 'Nacimiento',
      color: '#8e24aa',
      stage: 'Germinacion',
      data: plant.birthTime ? { time: plant.birthTime } : {},
    });
  }

  STAGE_CHANGE_META.forEach(({ field, timeField, stage }) => {
    if (plant[field]) {
      events.push({
        date: normalizeDate(plant[field]),
        type: 'stageChange',
        label: 'Cambio de etapa',
        color: STAGE_PALETTE[stage] || '#888',
        stage,
        data: { field, stage, ...(plant[timeField] ? { time: plant[timeField] } : {}) },
      });
    }
  });

  SUBCOLLECTION_META.forEach(({ key, type, color, label }) => {
    if (!plant[key]) return;
    Object.entries(plant[key]).forEach(([subId, entry]) => {
      if (!entry.date) return;
      events.push({ date: normalizeDate(entry.date), type, label, color, data: { ...entry, _id: subId } });
    });
  });

  // El peso seco es un dato único de la planta (no una subcolección diaria).
  if (plant.pesoSecoFecha && Number(plant.pesoSeco) > 0) {
    events.push({
      date: normalizeDate(plant.pesoSecoFecha),
      type: 'weighIn',
      label: 'Peso seco',
      color: '#E65100',
      data: {
        peso: Number(plant.pesoSeco),
        ...(plant.pesoSecoTime ? { time: plant.pesoSecoTime } : {}),
      },
    });
  }

  events.sort(compareEventsByDateTime);

  return events;
}

// Normaliza el nombre de la planta sacando el número final (ej: "AK-47 1" → "ak-47").
// Útil para agrupar plantas hermanas (misma genética) en los wizards de selección.
export function getBaseName(name) {
  return name?.replace(/\s+\d+$/, '').trim().toLowerCase() || '';
}

// === Cosechadas ===
// Las plantas en Secado/Curado ya no ocupan un lugar de cultivo: salen de
// "Activas" y del conteo del ambiente, pero siguen en `plants/active` para
// poder registrar pesos, fotos y finalmente archivarlas.
export function isHarvestedPlant(plant) {
  return !!plant && HARVESTED_STAGES.includes(plant.etapa);
}

export function isGrowingPlant(plant) {
  return !!plant && !isHarvestedPlant(plant);
}

// Proporción de materia seca esperada sobre el peso húmedo inicial. El peso
// seco estimado de una cosecha es el 22% del primer pesaje húmedo.
export { DRY_WEIGHT_RATIO, getEstimatedDryWeight };

// Fecha local → key estable para la subcolección de pesajes (YYYY-MM-DD).
// La key es la que garantiza un único registro por día: guardar de nuevo la
// misma fecha reemplaza el pesaje en vez de duplicarlo.
export function getWeighInDateKey(value) {
  const date = value instanceof Date ? value : parseDate(value);
  if (!date || Number.isNaN(date.getTime())) return '';
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

// Timestamp UTC (mediodía) → misma key ISO que usa la subcolección de pesajes.
const timestampToDateKey = (timestamp) => {
  if (timestamp == null) return '';
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return '';
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-${String(date.getUTCDate()).padStart(2, '0')}`;
};

// El secado termina al pasar a Curado. `finalSecado` se escribe en ese cambio,
// pero los datos viejos pueden tener sólo `inicioCurado`/`inicioEnfrascado`.
export function isDryingFinished(plant) {
  if (!plant) return false;
  return Boolean(
    plant.finalSecado ||
    plant.inicioCurado ||
    plant.inicioEnfrascado ||
    plant.etapa === 'Curado' ||
    plant.etapa === 'Enfrascado'
  );
}

// Pesajes húmedos diarios del secado, normalizados y ordenados por fecha.
// Las plantas viejas sólo tienen `pesoHumedo`: se sintetiza un único pesaje
// para que la barra siga mostrando el dato sin migración.
export function getDryingWeighIns(plant) {
  const harvestTs = parseDateToTimestamp(normalizeDate(plant?.inicioSecado));
  const records = Object.entries(plant?.pesajes || {})
    .map(([key, entry]) => {
      const pesoHumedo = Number(entry?.pesoHumedo);
      const date = normalizeDate(entry?.date);
      const timestamp = parseDateToTimestamp(date);
      if (!Number.isFinite(pesoHumedo) || pesoHumedo <= 0 || timestamp == null) return null;
      return { ...entry, key, date, pesoHumedo, timestamp };
    })
    .filter(Boolean)
    // Un pesaje anterior a la cosecha no pertenece al secado.
    .filter((record) => harvestTs == null || record.timestamp >= harvestTs)
    .sort((a, b) => a.timestamp - b.timestamp);

  // El día de cosecha (`inicioSecado`) es el último día de Lavado y a la vez
  // el día del primer dato (0% de secado). Si el primer pesaje se cargó más
  // tarde, igual debe verse desde ese día: la barra arranca en 0 y recién
  // avanza con los pesajes siguientes.
  if (records.length > 0 && harvestTs != null && records[0].timestamp > harvestTs) {
    records[0] = { ...records[0], timestamp: harvestTs };
  }

  if (records.length > 0) return records;

  const legacy = Number(plant?.pesoHumedo);
  if (!Number.isFinite(legacy) || legacy <= 0) return [];
  const legacyDate = normalizeDate(plant?.inicioSecado);
  return [{
    key: 'legacy',
    date: legacyDate,
    pesoHumedo: legacy,
    timestamp: parseDateToTimestamp(legacyDate) ?? 0,
    legacy: true,
  }];
}

// Estado completo de la barra de secado. El avance se mide por pérdida de agua:
// 0% en el peso húmedo inicial y 100% cuando el último pesaje llega al peso
// seco estimado (o cuando ya se cargó el peso seco real). Con `selectedDay`
// sólo se consideran los pesajes y el cierre seco ocurridos hasta ese día.
export function getDryingSummary(plant, selectedDay = null) {
  const allWeighIns = getDryingWeighIns(plant);
  const selectedTs = selectedDay instanceof Date
    ? Date.UTC(selectedDay.getFullYear(), selectedDay.getMonth(), selectedDay.getDate(), 12, 0, 0)
    : parseDateToTimestamp(normalizeDate(selectedDay));
  const weighIns = selectedTs != null
    ? allWeighIns.filter((record) => record.timestamp <= selectedTs)
    : allWeighIns;

  const selectedDayKey = selectedDay ? getWeighInDateKey(selectedDay) : '';
  const harvestDayKey = getWeighInDateKey(plant?.inicioSecado);
  const firstDayKey = harvestDayKey
    || (allWeighIns[0] ? timestampToDateKey(allWeighIns[0].timestamp) : null);
  const isFirstDay = Boolean(selectedDayKey && firstDayKey && selectedDayKey === firstDayKey);

  // Los extremos sólo se muestran desde el primer pesaje en adelante: al
  // navegar a un día anterior al inicio del secado la barra queda vacía.
  const hasWet = weighIns.length > 0;
  // El peso húmedo inicial es el extremo izquierdo de la barra. Se conserva el
  // legacy aunque ya existan pesajes diarios: es el punto de partida del
  // secado y no debe moverse al corregir un día intermedio.
  const startWeight = hasWet
    ? (Number(plant?.pesoHumedo) > 0
      ? Number(plant.pesoHumedo)
      : weighIns[0]?.pesoHumedo ?? null)
    : null;
  // El estimado se guarda la primera vez que se registra el peso húmedo y no
  // se recalcula con los pesajes siguientes. Las plantas viejas sin el campo
  // caen al cálculo sobre el peso inicial.
  const storedEstimate = Number(plant?.pesoSecoEstimado);
  const estimatedDry = hasWet
    ? (Number.isFinite(storedEstimate) && storedEstimate > 0
      ? storedEstimate
      : getEstimatedDryWeight(startWeight))
    : null;
  const latest = weighIns[weighIns.length - 1] || null;
  const latestWeight = latest?.pesoHumedo ?? null;

  // El cierre real también respeta la navegación: recién aparece desde el día
  // en que terminó el secado. Si el dato viejo no tiene fecha propia, se usa
  // el inicio de Curado como referencia.
  const dryCloseDate = plant?.pesoSecoFecha
    || plant?.finalSecado
    || plant?.inicioCurado
    || plant?.inicioEnfrascado;
  const dryDateTs = parseDateToTimestamp(normalizeDate(dryCloseDate));
  const actualDryVisible = Number(plant?.pesoSeco) > 0
    && (selectedTs == null || dryDateTs == null || dryDateTs <= selectedTs);
  const actualDry = actualDryVisible ? Number(plant.pesoSeco) : null;
  const lastDayKey = actualDryVisible ? getWeighInDateKey(dryCloseDate) : null;

  const percentFor = (weight) => {
    if (startWeight == null || estimatedDry == null) return 0;
    const totalLoss = startWeight - estimatedDry;
    if (totalLoss <= 0) return 100;
    const percent = ((startWeight - Number(weight)) / totalLoss) * 100;
    return Math.max(0, Math.min(100, percent));
  };

  // En el día de cosecha la barra siempre arranca en 0: ese es el dato húmedo
  // inicial, aunque se hayan cargado otros pesajes con la misma fecha.
  const markers = weighIns.map((record) => ({
    ...record,
    percent: isFirstDay ? 0 : percentFor(record.pesoHumedo),
  }));

  // Medición grande del centro: es el peso vigente al día seleccionado (el
  // último pesaje conocido hasta ese día). No se muestra en el primer día (el
  // valor ya está en el extremo húmedo) ni en el día del cierre seco (ya está
  // en el extremo seco).
  const dailyWeight = !isFirstDay
    && selectedDayKey !== lastDayKey
    && latestWeight != null
    ? latestWeight
    : null;

  let percentage = markers.length > 0 ? markers[markers.length - 1].percent : 0;
  if (isFirstDay) percentage = 0;
  if (actualDry != null) percentage = 100;

  return {
    startWeight,
    latestWeight,
    estimatedDry,
    actualDry,
    dailyWeight,
    percentage,
    markers,
    weighIns,
    dryingFinished: isDryingFinished(plant),
  };
}

// Acción de pesaje después de cosechar. Durante el Secado se carga el peso
// húmedo todos los días (un registro por fecha); el peso seco recién aparece
// cuando la planta pasó a Curado. Con el peso seco cargado queda deshabilitado.
export function getHarvestWeightAction(plant, now = new Date()) {
  if (!plant || plant.isArchived || !isHarvestedPlant(plant)) return null;

  if (!isDryingFinished(plant)) {
    const todayKey = getWeighInDateKey(now);
    const todayRecord = todayKey ? plant.pesajes?.[todayKey] : null;
    return {
      tipo: 'humedo',
      label: 'Peso húmedo',
      sub: todayRecord ? 'Hoy registrado' : 'Pesaje diario',
      color: '#0277BD',
      disabled: !!todayRecord,
    };
  }

  return {
    tipo: 'seco',
    label: 'Peso seco',
    sub: plant.pesoSeco ? 'Completado' : 'Pesaje final',
    color: '#E65100',
    disabled: !!plant.pesoSeco,
  };
}

// Devuelve las plantas activas que comparten ambiente con la planta de origen
// (la que se pasó por ?id= al entrar al wizard). Si no hay planta de origen
// (p. ej. se entró sin id) o no existe, devuelve todas las plantas.
// Las plantas sin ambiente se agrupan entre sí (ambiente "Sin ambiente").
// Con `excludeHarvested` se sacan las cosechadas; si la planta de origen ya
// está cosechada, se devuelve solo esa planta (no se mezcla con el cultivo).
export function getAmbientPlants(activePlants, originPlantId, { excludeHarvested = false } = {}) {
  const plants = activePlants || [];
  const origin = originPlantId ? plants.find((p) => p.id === originPlantId) : null;

  if (excludeHarvested && origin && isHarvestedPlant(origin)) return [origin];

  if (!originPlantId || !origin) {
    return excludeHarvested ? plants.filter(isGrowingPlant) : plants;
  }

  const originAmbiente = origin.ambienteId || null;
  const scoped = plants.filter((p) => (p.ambienteId || null) === originAmbiente);
  return excludeHarvested ? scoped.filter(isGrowingPlant) : scoped;
}

// Agrupa plantas por ambiente para listados de selección. Devuelve secciones
// ordenadas por número de ambiente (1, 2, 3...) y deja "Sin ambiente" al
// final. Dentro de cada sección se conserva el orden original de `plants`.
// Las plantas con un `ambienteId` que ya no existe caen en "Sin ambiente".
export function groupPlantsByAmbiente(plants, ambientes) {
  const sections = new Map();

  (plants || []).forEach((plant) => {
    const ambiente = plant?.ambienteId ? ambientes?.[plant.ambienteId] : null;
    const key = ambiente ? plant.ambienteId : null;
    if (!sections.has(key)) {
      sections.set(key, {
        key,
        number: ambiente?.number ?? null,
        rdwc: !!ambiente?.rdwc,
        plants: [],
      });
    }
    sections.get(key).plants.push(plant);
  });

  return [...sections.values()].sort((a, b) => {
    if (a.number == null) return b.number == null ? 0 : 1;
    if (b.number == null) return -1;
    return String(a.number).localeCompare(String(b.number), undefined, { numeric: true });
  });
}

// === RDWC ===

// Sistema 4+1: 4 satélites de 3 L + el balde central del ambiente.
export const RDWC_SATELLITE_COUNT = 4;
export const RDWC_SATELLITE_VOLUME = 3;

// Un ambiente es RDWC si tiene la bandera activa. `ambientes` es el mapa
// `plants/ambientes` ({ [id]: { number, dimensions, rdwc, centralVolume } }).
export function isRdwcAmbiente(ambientes, ambienteId) {
  if (!ambienteId || !ambientes) return false;
  return !!ambientes[ambienteId]?.rdwc;
}

// Agrupa las plantas en cultivo por ambiente RDWC. Devuelve { [ambienteId]: [plantId] }.
// Las cosechadas no entran: ya no forman parte del sistema de riego.
export function getRdwcGroups(plants, ambientes) {
  const groups = {};
  (plants || []).forEach((p) => {
    if (isGrowingPlant(p) && isRdwcAmbiente(ambientes, p.ambienteId)) {
      if (!groups[p.ambienteId]) groups[p.ambienteId] = [];
      groups[p.ambienteId].push(p.id);
    }
  });
  return groups;
}

// Volumen de solución del sistema RDWC, en litros.
// - Macetas de 10 L: todas las plantas comparten un único recipiente de 10 L.
// - Macetas de 3 L: 4 satélites de 3 L + el volumen del balde central cargado
//   en el ambiente (si falta, devuelve 0 para que el wizard pida el dato).
export function getRdwcSolutionVolume(ambiente, plant) {
  const potVolume = Number(plant?.potVolume) || 0;
  if (potVolume === RDWC_SATELLITE_VOLUME) {
    const central = Number(ambiente?.centralVolume) || 0;
    if (central <= 0) return 0;
    return RDWC_SATELLITE_VOLUME * RDWC_SATELLITE_COUNT + central;
  }
  return potVolume;
}

// `true` cuando el RDWC está en la etapa de satélites de 3 L (4+1).
export function usesRdwcSatellites(plant) {
  return Number(plant?.potVolume) === RDWC_SATELLITE_VOLUME;
}

// Selección inicial del wizard: si la planta de origen está en un ambiente
// RDWC, se seleccionan todas las plantas de ese ambiente; si no, solo la de
// origen. Las cosechadas nunca entran al bloque RDWC; si el origen ya está
// cosechada, queda seleccionada sola.
export function getInitialPlantSelection(activePlants, ambientes, originPlantId) {
  if (!originPlantId) return new Set();
  const origin = (activePlants || []).find((p) => p.id === originPlantId);
  if (isHarvestedPlant(origin)) return new Set([originPlantId]);
  if (origin?.ambienteId && isRdwcAmbiente(ambientes, origin.ambienteId)) {
    return new Set(
      (activePlants || [])
        .filter((p) => p.ambienteId === origin.ambienteId && isGrowingPlant(p))
        .map((p) => p.id)
    );
  }
  return new Set([originPlantId]);
}

// Selección inicial del wizard de fotos. En un balde compartido (RDWC con
// macetas de 10 L) todas las plantas del ambiente riegan del mismo recipiente,
// así que la foto les corresponde a todas y se preseleccionan. Con satélites de
// 3 L cada planta tiene su propia maceta y el wizard recorre el orden guardado:
// - Si el ambiente todavía no tiene fotos de hoy (`loopStarted: false`), se
//   empieza por la primera planta del orden, sin importar desde cuál se entró.
// - Si el loop ya arrancó, se respeta la planta de origen (`originPlantId`).
// `excludeIds` permite saltear plantas bloqueadas (fotos completas de hoy o un
// lote todavía en la cola).
export function getInitialPhotoSelection(activePlants, ambientes, originPlantId, {
  loopStarted = false,
  excludeIds,
} = {}) {
  if (!originPlantId) return new Set();
  const origin = (activePlants || []).find((p) => p.id === originPlantId);
  if (!origin) return new Set();
  const excluded = excludeIds || new Set();

  const sharesContainer =
    isGrowingPlant(origin) &&
    !usesRdwcSatellites(origin) &&
    isRdwcAmbiente(ambientes, origin.ambienteId);

  if (sharesContainer) {
    return new Set(
      (activePlants || [])
        .filter((p) => (
          p.ambienteId === origin.ambienteId &&
          isGrowingPlant(p) &&
          !excluded.has(p.id)
        ))
        .map((p) => p.id)
    );
  }

  // Las cosechadas y las plantas sin ambiente quedan fuera del loop diario:
  // si se entró desde una, se conserva esa planta en vez de saltar a la
  // primera del orden.
  if (loopStarted || isHarvestedPlant(origin) || !origin.ambienteId) {
    return excluded.has(originPlantId) ? new Set() : new Set([originPlantId]);
  }

  const ambientPlants = getAmbientPlants(activePlants, originPlantId);
  const ambiente = origin.ambienteId ? ambientes?.[origin.ambienteId] : null;
  const firstPlant = getPhotoOrderPlants(ambientPlants, ambiente)
    .find((plant) => !excluded.has(plant.id));

  return new Set(firstPlant ? [firstPlant.id] : []);
}

// Orden de fotos configurado por ambiente. Los valores son posiciones (1..N)
// dentro del listado de plantas, no ids: así el sistema de 4 baldes conserva
// los 4 lugares aunque falte una planta, y se mantiene al agregar o quitar
// plantas.
export const PHOTO_ORDER_SIZE = 4;

// Orden por defecto para el sistema de 4 baldes. Se puede cambiar desde
// "Orden de fotos" en cada ambiente.
const DEFAULT_PHOTO_ORDER_BY_AMBIENTE = {
  2: [4, 3, 2, 1],
  3: [4, 3, 2, 1],
  4: [3, 4, 2, 1],
};

export function sortPlantsForPhotoOrder(plants) {
  return [...(plants || [])].sort((a, b) =>
    String(a.name || '').localeCompare(String(b.name || ''), undefined, { numeric: true })
  );
}

// Número de la planta a partir del nombre ("Genética 1" → 1). Es la identidad
// estable del orden de fotos: no depende de qué plantas estén cargadas hoy.
export function getPlantNumber(plant) {
  const match = String(plant?.name || '').match(/(\d+)\s*$/);
  const number = match ? Number(match[1]) : null;
  return Number.isInteger(number) && number > 0 ? number : null;
}

// Cantidad de lugares del orden. Siempre son 4 (o el número de planta más alto
// si alguna vez hay una 5), aunque el ambiente hoy tenga menos plantas.
export function getPhotoOrderSize(plants) {
  const list = plants || [];
  const numbers = list.map(getPlantNumber).filter((number) => number !== null);
  const maxNumber = numbers.length > 0 ? Math.max(...numbers) : 0;
  return Math.max(PHOTO_ORDER_SIZE, maxNumber);
}

// Posiciones del orden (números de planta) en la secuencia configurada. Si no
// hay una configuración guardada usa el orden por defecto del ambiente; si
// tampoco hay, el natural (1, 2, 3...). Siempre devuelve exactamente `size`
// números, aunque alguna planta no exista hoy.
export function getPhotoOrderPositions(ambiente, plants) {
  const size = getPhotoOrderSize(plants);
  if (size === 0) return [];

  const saved = Array.isArray(ambiente?.photoOrder) ? ambiente.photoOrder : null;
  let positions = null;

  if (saved && saved.length > 0) {
    // Formato nuevo: números de planta.
    if (saved.every((value) => Number.isInteger(value))) {
      positions = saved;
    } else {
      // Compatibilidad con el formato anterior (ids de planta). Si el orden
      // guardado era el natural (el default viejo), se ignora para aplicar el
      // orden por defecto del ambiente.
      const byId = new Map((plants || []).map((plant) => [plant.id, plant]));
      const migrated = saved
        .map((id) => getPlantNumber(byId.get(id)))
        .filter((number) => number !== null);
      const natural = Array.from({ length: size }, (_, index) => index + 1);
      const isNatural = migrated.length === natural.length
        && migrated.every((position, index) => position === natural[index]);
      if (migrated.length > 0 && !isNatural) positions = migrated;
    }
  }

  if (!positions) {
    // El orden por defecto por número de ambiente solo aplica al sistema de
    // satélites de 3 L. En un balde compartido de 10 L no hay secuencia.
    const hasSatelliteSystem = (plants || []).some((plant) => usesRdwcSatellites(plant));
    positions = hasSatelliteSystem
      ? (DEFAULT_PHOTO_ORDER_BY_AMBIENTE[Number(ambiente?.number)]
        || Array.from({ length: size }, (_, index) => index + 1))
      : Array.from({ length: size }, (_, index) => index + 1);
  }

  const valid = [];
  const seen = new Set();
  positions.forEach((position) => {
    if (position < 1 || position > size || seen.has(position)) return;
    valid.push(position);
    seen.add(position);
  });
  for (let position = 1; position <= size; position += 1) {
    if (!seen.has(position)) valid.push(position);
  }
  return valid;
}

// Entradas del orden para el wizard de fotos: una por cada número de la
// secuencia, con `plant: null` cuando ese número no existe hoy.
//
// Un número puede estar repetido cuando se mezclan tandas y sus nombres no
// coinciden con el lugar físico. En ese caso no se descarta ninguna planta:
// - La candidata del grupo con más hermanas en el ambiente se queda con el
//   número (la tanda original suele tener más plantas que la recién sumada).
// - Las plantas que no entran en su número (repetidas o sin número) completan
//   primero los lugares vacíos antes de mostrar un placeholder.
// - Si todavía sobran plantas, se agregan al final para que siempre se puedan
//   fotografiar.
export function getPhotoOrderEntries(plants, ambiente) {
  const list = plants || [];
  const candidatesByNumber = new Map();
  const baseNameCounts = new Map();

  list.forEach((plant) => {
    const baseName = getBaseName(plant?.name);
    baseNameCounts.set(baseName, (baseNameCounts.get(baseName) || 0) + 1);

    const number = getPlantNumber(plant);
    if (number === null) return;
    if (!candidatesByNumber.has(number)) candidatesByNumber.set(number, []);
    candidatesByNumber.get(number).push(plant);
  });

  const usedIds = new Set();
  const entries = getPhotoOrderPositions(ambiente, list).map((number) => {
    const candidates = candidatesByNumber.get(number) || [];
    // Ante un número repetido gana la planta cuyo nombre base tiene más
    // hermanas en el ambiente; si empatan, la primera de la lista.
    const plant = candidates.reduce((best, candidate) => {
      if (usedIds.has(candidate.id)) return best;
      if (!best) return candidate;
      const candidateCount = baseNameCounts.get(getBaseName(candidate?.name)) || 0;
      const bestCount = baseNameCounts.get(getBaseName(best?.name)) || 0;
      return candidateCount > bestCount ? candidate : best;
    }, null);

    if (plant) usedIds.add(plant.id);
    return { number, plant };
  });

  // Las plantas que no quedaron en su número (duplicadas o sin número) ocupan
  // los huecos antes de que el wizard muestre "Sin planta".
  const leftovers = list.filter((plant) => !usedIds.has(plant.id));
  entries.forEach((entry) => {
    if (entry.plant || leftovers.length === 0) return;
    const plant = leftovers.shift();
    usedIds.add(plant.id);
    entry.plant = plant;
  });

  return entries.concat(leftovers.map((plant) => ({ number: null, plant })));
}

// Plantas en el orden en que las recorre el wizard de fotos. Se busca cada
// número en las plantas actuales: los números sin planta (por ejemplo, la 4
// cuando hoy hay 3) simplemente se saltean. Las plantas con número repetido o
// sin número se conservan (ver getPhotoOrderEntries).
export function getPhotoOrderPlants(plants, ambiente) {
  return getPhotoOrderEntries(plants, ambiente)
    .map((entry) => entry.plant)
    .filter(Boolean);
}

// Siguiente planta del grupo para "Cargar otra" en el wizard de fotos. El
// grupo ya viene en el orden en que se recorre (el configurado en el ambiente
// o el natural de la lista). Se toma la última planta cargada y se devuelve la
// que sigue; `excludedIds` permite saltear plantas que ya no se pueden cargar
// (por ejemplo, porque ya tienen las fotos de hoy cargadas). Si no hay
// siguiente (o nada del grupo se cargó), devuelve null para que el wizard
// arranque sin ninguna planta seleccionada.
export function getNextPlantInGroup(groupPlants, completedPlantIds, excludedIds) {
  const completed = new Set(completedPlantIds || []);
  const excluded = excludedIds || new Set();
  const group = groupPlants || [];
  let lastIndex = -1;
  group.forEach((plant, index) => {
    if (completed.has(plant.id)) lastIndex = index;
  });
  if (lastIndex < 0) return null;
  return group.slice(lastIndex + 1).find((plant) => !excluded.has(plant.id)) || null;
}

// Normaliza la dosis original (cronograma) y la aplicada para guardar el
// registro del ajuste. Si se eligió un preset (25/50/75), se conserva ese
// porcentaje aunque la dosis se redondee para mostrar.
export function buildDoseAdjustment({ originalDose, appliedDose, presetPercent }) {
  const original = Number(originalDose) || 0;
  const applied = Number(appliedDose) || 0;
  const dosePercent = presetPercent !== undefined && presetPercent !== null
    ? presetPercent
    : original > 0
      ? Math.round((applied / original) * 100)
      : null;

  return {
    originalDose: original,
    appliedDose: applied,
    dosePercent,
    edited: applied !== original,
  };
}

// Orden manual de la biblioteca de nutrientes (drag & drop en /nutrientes).
// Los que todavía no tienen `order` van al final, respetando el orden original de
// la lista (que en RTDB es el de las push-keys, o sea el de creación).
export function sortNutrientsByOrder(nutrients = []) {
  return [...nutrients].sort((a, b) => {
    const ao = Number.isFinite(a?.order) ? a.order : Number.MAX_SAFE_INTEGER;
    const bo = Number.isFinite(b?.order) ? b.order : Number.MAX_SAFE_INTEGER;
    return ao - bo;
  });
}

// Día con el que se abre una planta archivada: el día de cosecha
// (inicioSecado), que además es el último día de "Lavado de Raices". Si no hay
// Secado, usa la fecha de archivado. Null si no hay ninguna referencia válida.
export function getArchivedPlantDay(plant) {
  if (!plant?.isArchived) return null;

  const harvest = parseDate(plant.inicioSecado);
  if (harvest && !Number.isNaN(harvest.getTime())) {
    harvest.setHours(0, 0, 0, 0);
    return harvest;
  }

  const archived = parseDate(plant.fechaArchivado);
  if (archived && !Number.isNaN(archived.getTime())) {
    archived.setHours(0, 0, 0, 0);
    return archived;
  }

  return null;
}

// Campos de fecha que marcan el inicio de cada etapa. `Enfrascado` es la
// variante legacy de Curado: alcanza con que exista una de las dos.
const STAGE_START_DATE_FIELDS = {
  Germinacion: ['birthDate'],
  Vegetativo: ['inicioVegetativo'],
  Floracion: ['inicioFloracion'],
  'Lavado de Raices': ['inicioLavado'],
  Secado: ['inicioSecado'],
  Curado: ['inicioCurado', 'inicioEnfrascado'],
};

const STAGE_DATE_SEQUENCE = Object.keys(STAGE_START_DATE_FIELDS);

// Timestamp UTC (mediodía) del inicio efectivo de una etapa. Null si la planta
// todavía no registró esa etapa. El día de cosecha (inicioSecado) sigue
// perteneciendo a Lavado de Raices: Secado empieza a correr al día siguiente.
export function getStageStartTimestamp(plant, stage) {
  const fields = STAGE_START_DATE_FIELDS[stage] || [];
  for (const field of fields) {
    const timestamp = parseDateToTimestamp(plant?.[field]);
    if (timestamp != null) {
      return stage === 'Secado' ? timestamp + DAY_MS : timestamp;
    }
  }
  return null;
}

// Etapa y día dentro de la etapa para una fecha. El día de inicio cuenta como
// día 1. Si la fecha cae después del último inicio registrado (por ejemplo, un
// día futuro), se conserva la última etapa y el contador sigue avanzando.
export function getStageDayInfo(plant, dateKey) {
  const timestamp = typeof dateKey === 'number'
    ? dateKey
    : parseDateToTimestamp(normalizeDate(dateKey));
  if (timestamp == null || !plant) return null;

  let currentStage = null;
  let currentStart = null;
  STAGE_DATE_SEQUENCE.forEach((stage) => {
    const start = getStageStartTimestamp(plant, stage);
    if (start != null && start <= timestamp && (currentStart == null || start > currentStart)) {
      currentStage = stage;
      currentStart = start;
    }
  });
  if (currentStage == null) return null;

  const days = Math.max(1, Math.floor((timestamp - currentStart) / DAY_MS) + 1);
  const showWeeks = currentStage === 'Vegetativo' || currentStage === 'Floracion';
  const weeks = showWeeks ? Math.max(1, Math.floor((days - 1) / 7) + 1) : null;

  // La Floración sigue contando durante el Lavado de Raíces. El visor de fotos
  // muestra los dos contadores para no perder la semana de flora al navegar.
  let flowering = null;
  if (currentStage === 'Lavado de Raices') {
    const floweringStart = getStageStartTimestamp(plant, 'Floracion');
    if (floweringStart != null && floweringStart <= timestamp) {
      const floweringDays = Math.max(1, Math.floor((timestamp - floweringStart) / DAY_MS) + 1);
      flowering = {
        stage: 'Floracion',
        days: floweringDays,
        weeks: Math.max(1, Math.floor((floweringDays - 1) / 7) + 1),
      };
    }
  }

  const detail = flowering
    ? `Día ${flowering.days} (S${flowering.weeks}) · ${days}d · Lavado`
    : `Día ${days}${weeks ? ` (S${weeks})` : ''} · ${currentStage}`;

  return {
    stage: currentStage,
    stageStart: currentStart,
    days,
    weeks,
    flowering,
    color: STAGE_PALETTE[currentStage] || null,
    detail,
  };
}

// Inicio de la etapa siguiente registrada: marca el fin de la etapa actual en
// los datos. Null si la etapa sigue abierta o es la última.
const getStageEndTimestamp = (plant, stage) => {
  const stageStart = getStageStartTimestamp(plant, stage);
  if (stageStart == null) return null;
  let end = null;
  STAGE_DATE_SEQUENCE.forEach((candidate) => {
    if (candidate === stage) return;
    const timestamp = getStageStartTimestamp(plant, candidate);
    if (timestamp != null && timestamp > stageStart && (end == null || timestamp < end)) {
      end = timestamp;
    }
  });
  return end;
};

const formatUtcDateKey = (timestamp) => {
  const date = new Date(timestamp);
  const day = String(date.getUTCDate()).padStart(2, '0');
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  return `${day}/${month}/${date.getUTCFullYear()}`;
};

// Traslada una fecha de una planta a otra manteniendo la misma etapa y el
// mismo día dentro de la etapa. Es la base del modo comparación: dos plantas
// pueden estar en fechas calendario distintas pero en el mismo punto del ciclo.
// Devuelve { dateKey, stage, days, weeks, color, detail, missing }:
// - missing: 'stage' si la planta destino todavía no inició esa etapa.
// - missing: 'day' si la planta destino ya pasó esa cantidad de días.
export function mapStageDayToPlant(sourcePlant, sourceDateKey, targetPlant) {
  const info = getStageDayInfo(sourcePlant, sourceDateKey);
  if (!info) return null;

  const base = {
    stage: info.stage,
    days: info.days,
    weeks: info.weeks,
    color: info.color,
    detail: info.detail,
    dateKey: null,
    missing: null,
  };

  const targetStart = getStageStartTimestamp(targetPlant, info.stage);
  if (targetStart == null) return { ...base, missing: 'stage' };

  const targetTimestamp = targetStart + (info.days - 1) * DAY_MS;
  const targetEnd = getStageEndTimestamp(targetPlant, info.stage);
  if (targetEnd != null && targetTimestamp >= targetEnd) {
    return { ...base, missing: 'day' };
  }

  const dateKey = formatUtcDateKey(targetTimestamp);
  // El detalle se recalcula con la planta destino: en Lavado de Raíces el
  // contador de flora depende del inicio de floración de cada planta.
  const targetInfo = getStageDayInfo(targetPlant, dateKey);
  return {
    ...base,
    detail: targetInfo?.detail || base.detail,
    flowering: targetInfo?.flowering || null,
    dateKey,
  };
}

// Devuelve los rangos de etapa como [{ stage, color, start, end }] con timestamps UTC.
// El fin de una etapa es el inicio efectivo de la siguiente: el día de cosecha
// queda dentro de Lavado de Raices y Secado arranca al día siguiente. El end de
// la etapa actual es hoy; los stages no iniciados no aparecen.
export function getStageRanges(plant) {
  if (!plant) return [];
  const ranges = [];
  const today = new Date();
  const todayTs = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate(), 23, 59, 59, 999);

  STAGE_DATE_SEQUENCE.forEach((stage) => {
    const startTs = getStageStartTimestamp(plant, stage);
    if (startTs == null) return;

    const endTs = getStageEndTimestamp(plant, stage) ?? todayTs;
    if (startTs >= endTs) return;

    ranges.push({
      stage,
      color: STAGE_PALETTE[stage] || '#888',
      start: startTs,
      end: endTs,
    });
  });

  return ranges;
}

// Inicios efectivos de etapa registrados, ordenados cronológicamente. Para
// Secado se usa el día siguiente a la cosecha (ver getStageStartTimestamp).
const getStageStartTimestamps = (plant) => STAGE_DATE_SEQUENCE
  .map((stage) => getStageStartTimestamp(plant, stage))
  .filter((ts) => ts != null)
  .sort((a, b) => a - b);

const utcDateToLocalDate = (ts) => {
  const date = new Date(ts);
  return new Date(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
};

// Último día de la etapa inmediatamente anterior a la que contiene `day`.
// Se usa para navegar el historial hacia atrás por etapas (Shift + ↓).
export function getPreviousStageLastDay(plant, day) {
  if (!plant || !day) return null;

  const selectedTs = Date.UTC(day.getFullYear(), day.getMonth(), day.getDate(), 12, 0, 0);
  const stageStarts = getStageStartTimestamps(plant);

  // Última etapa que ya empezó a la fecha seleccionada.
  const currentIndex = stageStarts.reduce(
    (acc, ts, index) => (ts <= selectedTs ? index : acc),
    -1
  );
  if (currentIndex <= 0) return null;

  // El último día de la anterior es el día previo al inicio de la actual.
  return utcDateToLocalDate(stageStarts[currentIndex] - DAY_MS);
}

// Último día de la etapa inmediatamente siguiente a la que contiene `day`.
// Se usa para navegar el historial hacia adelante por etapas (Shift + ↑).
// La etapa en curso termina hoy: si todavía no tiene fecha de fin, hoy cuenta
// como su último día.
export function getNextStageLastDay(plant, day, now = new Date()) {
  if (!plant || !day) return null;

  const selectedTs = Date.UTC(day.getFullYear(), day.getMonth(), day.getDate(), 12, 0, 0);
  const stageStarts = getStageStartTimestamps(plant);
  const stageEnds = [];

  // Fines de las etapas que ya tienen una siguiente registrada.
  for (let i = 0; i < stageStarts.length - 1; i += 1) {
    stageEnds.push(stageStarts[i + 1] - DAY_MS);
  }

  // La etapa en curso se considera terminada hoy. En archivadas no hay una
  // etapa en curso, así que solo cuentan los fines registrados.
  if (!plant.isArchived) {
    const todayTs = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate(), 12, 0, 0);
    if (stageStarts.some((ts) => ts <= todayTs)) stageEnds.push(todayTs);
  }

  const nextEnd = stageEnds
    .filter((ts) => ts > selectedTs)
    .sort((a, b) => a - b)[0];
  if (nextEnd == null) return null;

  return utcDateToLocalDate(nextEnd);
}
