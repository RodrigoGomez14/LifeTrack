import React, { useMemo, useRef, useCallback, useState } from 'react';
import Chart from 'react-apexcharts';
import { Box, IconButton, Tooltip, Typography, useTheme, useMediaQuery, alpha, lighten } from '@mui/material';
import ZoomInIcon from '@mui/icons-material/ZoomIn';
import ZoomOutIcon from '@mui/icons-material/ZoomOut';
import RestartAltIcon from '@mui/icons-material/RestartAlt';
import { useSkipEnterOnMount } from '../../design-system';
import { isTypingTarget, isWizardOpen } from '../../utils/keyboard';
import { parseDateToTimestamp } from './plantsHelpers';

const DAY_MS = 24 * 60 * 60 * 1000;

// Distancia máxima (px) entre pointerdown y click para considerarlo un click
// real. Más que esto es un arrastre de zoom y no debe seleccionar un día.
const CLICK_DRAG_THRESHOLD = 6;

// Jerarquía de trazos discontinuos del gráfico:
// - datos interpolados entre días sin log: hilo punteado fino
// - acciones del día (verticales): punteado grueso y visible
// - tallo pH medido → regulado (vertical): hilo fino, casi decorativo
// La grilla queda sólida y tenue (ver `grid`), fuera de esta jerarquía.
const SOLID_STROKE_WIDTH = 2.5;
const INTERPOLATED_STROKE_WIDTH = 1;
const INTERPOLATED_DASH_ARRAY = 4;
const ACTION_DASH_ARRAY = 5;
const ACTION_STROKE_WIDTH = 2;
const ACTION_OPACITY = 0.8;
const ACTION_COLOR_GAP_PX = 3;
const PH_REGULATION_DASH_ARRAY = '2 3';
const PH_REGULATION_STROKE_WIDTH = 1;
const PH_REGULATION_OPACITY = 0.55;
// El punto del pH medido sobre el tallo usa un verde más brillante que la
// serie para no perderse contra el fondo y la propia línea de pH.
const PH_REGULATION_DOT_COLOR = '#76FF03';
const PH_REGULATION_DOT_RADIUS = 3.5;
const PH_REGULATION_DOT_STROKE_WIDTH = 1.75;

// Convierte una posición X dentro del área de trazado al índice de día.
// El eje X es numérico (1..N): cada día tiene un solo punto, también cuando
// hubo regulación de pH. La regulación se dibuja como un tallo en ese mismo x.
export const getDayIndexFromX = (x, plotWidth, minX, maxX, dayCount) => {
  if (!(plotWidth > 0) || !(maxX > minX) || dayCount <= 0) return null;
  const ratio = Math.min(1, Math.max(0, x / plotWidth));
  const value = minX + ratio * (maxX - minX);
  return Math.min(dayCount - 1, Math.max(0, Math.round(value) - 1));
};

// Las bandas de etapa se parten en tramos de 7 días para alternar dos tonos.
// El corte arranca en el inicio de cada etapa (no en el lunes): así se
// distingue la semana 1, 2, 3… dentro del mismo período.
export const STAGE_WEEK_DAYS = 7;
export const STAGE_BAND_OPACITIES = [0.15, 0.28];

export const buildStageBandSegments = (band, weekDays = STAGE_WEEK_DAYS) => {
  const total = band.end - band.start;
  if (!(total > 0) || !(weekDays > 0)) return [];
  const segments = [];
  for (let offset = 0; offset < total; offset += weekDays) {
    segments.push({
      start: band.start + offset,
      end: Math.min(band.end, band.start + offset + weekDays),
      tone: Math.floor(offset / weekDays) % 2,
    });
  }
  return segments;
};


// Días (y semana en Vegetativo/Floración) que la planta lleva en la etapa que
// contiene `ts`, con el mismo criterio que la barra de progreso del header: el
// día de inicio cuenta como día 1. Devuelve null si la fecha no cae en ninguna
// etapa registrada.
const buildStageLabel = (range, ts) => {
  const days = Math.max(1, Math.round((ts - range.start) / DAY_MS) + 1);
  const week = Math.max(1, Math.floor((days - 1) / 7) + 1);
  const showWeek = range.stage === 'Vegetativo' || range.stage === 'Floracion';
  return {
    label: `${days}d${showWeek ? ` (S${week})` : ''}`,
    stage: range.stage,
    color: range.color,
  };
};

const getStageMeta = (stageRanges, ts) => {
  const range = stageRanges.find((r) => ts >= r.start && ts < r.end);
  if (!range) return null;

  const current = buildStageLabel(range, ts);
  // La Floración sigue contando durante el Lavado de Raíces: técnicamente la
  // etapa no terminó hasta la cosecha. En el tooltip se muestra su contador a
  // la izquierda del contador del lavado.
  if (range.stage === 'Lavado de Raices') {
    const floraRange = stageRanges.find((r) => r.stage === 'Floracion');
    if (floraRange) {
      return { stages: [buildStageLabel(floraRange, ts), current] };
    }
  }

  return { stages: [current] };
};

const tsToLabel = (ts) => {
  const d = new Date(ts);
  return `${d.getUTCDate().toString().padStart(2, '0')}/${(d.getUTCMonth() + 1).toString().padStart(2, '0')}`;
};

// Tiempo transcurrido desde el día del punto, con el mismo formato corto que
// la etapa: "hace 8d (1S)". La semana se agrega recién al completar 7 días.
export const getDaysAgoLabel = (ts, now = Date.now()) => {
  if (!Number.isFinite(ts)) return '';
  const nowDate = new Date(now);
  const todayTs = Date.UTC(nowDate.getFullYear(), nowDate.getMonth(), nowDate.getDate(), 12);
  const days = Math.max(0, Math.round((todayTs - ts) / DAY_MS));
  if (days === 0) return 'hoy';
  const weeks = Math.floor(days / 7);
  return `hace ${days}d${weeks >= 1 ? ` (${weeks}S)` : ''}`;
};

// Rellena linealmente los `null` internos de una serie: entre el último valor
// conocido y el siguiente, reparte la diferencia en partes iguales según los días.
// Los `null` iniciales/finales quedan intactos (no inventamos fuera de lo medido).
const interpolateGaps = (arr) => {
  const out = arr.slice();
  let prevIdx = -1;
  for (let i = 0; i < out.length; i++) {
    if (out[i] == null) continue;
    if (prevIdx !== -1) {
      const span = i - prevIdx;
      if (span > 1) {
        const from = out[prevIdx];
        const to = out[i];
        for (let k = 1; k < span; k++) {
          out[prevIdx + k] = Math.round((from + ((to - from) * k) / span) * 100) / 100;
        }
      }
    }
    prevIdx = i;
  }
  return out;
};

// Separa una serie ya interpolada en los días con log y los tramos inventados
// para unirlos. Apex dibuja la primera como línea continua y la segunda
// punteada. Los extremos de cada hueco se incluyen en el tramo punteado para
// que empalme con la línea continua sin dejar un día sin dibujar.
// `measured[i]` marca los días con algún registro (aunque el valor se arrastre
// del último log); el resto son días sin log rellenados por interpolación.
export const splitGapSeries = (filled, measured) => {
  const solid = filled.map(() => null);
  const dashed = filled.map(() => null);
  for (let i = 0; i < filled.length; i++) {
    const value = filled[i];
    if (value == null) continue;
    if (measured[i]) {
      solid[i] = value;
      const gapBefore = i > 0 && filled[i - 1] != null && !measured[i - 1];
      const gapAfter = i < filled.length - 1 && filled[i + 1] != null && !measured[i + 1];
      if (gapBefore || gapAfter) dashed[i] = value;
    } else {
      dashed[i] = value;
    }
  }
  return { solid, dashed };
};

// Etiqueta corta de cada tipo de poda (misma que usa el wizard de Nueva Poda).
const PRUNING_TITLES = {
  Apical: 'Poda Apical',
  FIM: 'Técnica FIM',
  Bajos: 'Poda de Bajos',
  Hojas: 'Defoliación',
  LST: 'LST',
};

// Título breve de una actividad para mostrarlo en el tooltip del gráfico.
const getActionTitle = (event) => {
  const d = event.data || {};
  switch (event.type) {
    case 'pruning':
      return PRUNING_TITLES[d.type] || 'Poda';
    case 'irrigation':
      if (d.type === 'solution') {
        if (d.solutionAction === 'relleno') return 'Relleno del depósito';
        if (d.solutionAction === 'cambio de solucion') return 'Cambio de Solución';
        return 'Nueva Solución';
      }
      // Suplemento = solo aditivos, sin medición ni volumen de riego.
      if (d.aditives?.length && d.ph == null && d.ec == null && d.ppm == null && d.quantity == null) return 'Suplemento';
      return 'Riego';
    case 'insecticide':
      return 'Insecticida';
    case 'additive':
      return 'Aditivo foliar';
    case 'transplant':
      return 'Transplante';
    case 'image':
      return 'Foto';
    default:
      return event.label || '';
  }
};

// Detalle corto de la acción (lo que no se ve en el título). Sin pH/EC:
// esos valores ya están en las filas de medidas del tooltip.
const getActionDetail = (event) => {
  const d = event.data || {};
  switch (event.type) {
    case 'irrigation': {
      if (d.type === 'solution') {
        const parts = [];
        if (d.waterVolume) parts.push(`${Math.round(d.waterVolume / 100) / 10} L`);
        const n = d.nutrients?.length || 0;
        if (n) parts.push(`${n} nutriente${n === 1 ? '' : 's'}`);
        return parts.join(' · ');
      }
      if (d.aditives?.length) {
        const names = d.aditives.map((a) => a.name).filter(Boolean);
        return names.length > 3 ? `${names.slice(0, 3).join(', ')} +${names.length - 3}` : names.join(', ');
      }
      return d.quantity ? `${d.quantity} ml` : '';
    }
    case 'insecticide':
      return [d.treatmentType, d.appMethod].filter(Boolean).join(' · ');
    case 'additive': {
      const names = (d.aditives || []).map((a) => a.name).filter(Boolean);
      return names.length > 3 ? `${names.slice(0, 3).join(', ')} +${names.length - 3}` : names.join(', ');
    }
    case 'transplant':
      return `${d.previousPot || '?'}L → ${d.newPot || '?'}L`;
    case 'stageChange':
      return d.stage ? `Inicio de ${d.stage}` : '';
    case 'weighIn': {
      const weight = d.peso ?? d.pesoHumedo;
      return weight != null ? `${weight} g` : '';
    }
    case 'image':
      return d.description || '';
    default:
      return '';
  }
};

// Ajustes de dosis de una solución (para el bloque propio del tooltip).
const getDoseAdjustments = (event) => {
  const d = event.data || {};
  if (event.type !== 'irrigation' || d.type !== 'solution') return [];
  const source = d.doseAdjustments?.length
    ? d.doseAdjustments
    : (d.nutrients || []).filter((n) => n.edited && n.dosePercent != null);
  return source.filter((a) => a.dosePercent != null && a.dosePercent !== 100);
};

// Los textos del tooltip se inyectan como HTML: escapamos lo que viene del usuario.
const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[c]));

const formatDose = (value) => {
  const n = Math.round((Number(value) || 0) * 100) / 100;
  return String(n).replace('.', ',');
};

// Valor de una serie con su unidad, igual que antes se mostraba en el tooltip.
const formatSeriesValue = (name, value) => {
  if (value == null || value === '') return '-';
  if (name === 'EC') return `${Number(value).toFixed(2)} mS/cm`;
  if (name === 'pH') return value.toFixed(2);
  if (name === 'Temp') return `${value}°C`;
  return String(value);
};

// La media se muestra como referencia y no como medición: redondeamos distinto
// que el tooltip para que no parezca un valor puntual más preciso de lo que es.
const formatMean = (name, value) => {
  if (value == null) return '';
  if (name === 'pH') return value.toFixed(2);
  if (name === 'EC') return `${Number(value).toFixed(2)} mS/cm`;
  if (name === 'Temp') return `${value.toFixed(1)}°C`;
  return String(value);
};

// Espera después del último evento de zoom antes de recalcular la media: evita
// redibujar la anotación en cada frame mientras se arrastra la selección.
const VIEWPORT_MEAN_DEBOUNCE_MS = 250;

// Tiempo que el día seleccionado con el teclado queda marcado en el gráfico
// (crosshair + tooltip), para que la navegación se vea aunque el mouse no esté
// sobre el gráfico.
const DAY_HIGHLIGHT_DURATION_MS = 2500;

// Convierte el día local seleccionado al índice del eje numérico del gráfico.
// `chartStartTs` está en UTC (mediodía), igual que los puntos de las series.
export const getDayIndexFromDate = (date, chartStartTs) => {
  if (!(date instanceof Date) || Number.isNaN(date.getTime()) || chartStartTs == null) return null;
  const dayTs = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate(), 12, 0, 0);
  const index = Math.round((dayTs - chartStartTs) / DAY_MS);
  return Number.isFinite(index) ? index : null;
};

const rangesEqual = (a, b) => {
  if (!a || !b) return !a && !b;
  return Math.abs(a.minX - b.minX) < 0.0001 && Math.abs(a.maxX - b.maxX) < 0.0001;
};

const buildMeanAnnotation = (name, mean, color, background, offsetX = 8) => ({
  y: mean,
  borderColor: color,
  borderWidth: 1.5,
  strokeDashArray: 0,
  opacity: 0.8,
  label: {
    text: `media ${formatMean(name, mean)}`,
    position: 'left',
    textAnchor: 'start',
    offsetX,
    offsetY: -6,
    borderWidth: 0,
    style: {
      background,
      color,
      fontSize: '10px',
      fontWeight: 700,
      padding: { left: 4, right: 4, top: 2, bottom: 2 },
    },
  },
});

const PlantEvolutionChart = ({
  plant,
  stageRanges = [],
  timeline = [],
  onDaySelect,
  selectedDay,
  highlightToken = 0,
}) => {
  const theme = useTheme();
  const isDesktop = useMediaQuery(theme.breakpoints.up('sm'));

  if (!plant || !plant.birthDate) return null;

  return (
    <PlantEvolutionChartInner
      plant={plant}
      stageRanges={stageRanges}
      timeline={timeline}
      onDaySelect={onDaySelect}
      selectedDay={selectedDay}
      highlightToken={highlightToken}
      theme={theme}
      isDesktop={isDesktop}
    />
  );
};

const PlantEvolutionChartInner = ({
  plant,
  stageRanges,
  timeline,
  onDaySelect,
  selectedDay,
  highlightToken,
  theme,
  isDesktop,
}) => {
  const skipEnterOnMount = useSkipEnterOnMount();
  const multiActionRef = useRef(new Map());
  const stageBandsRef = useRef([]);
  const phRegulationsRef = useRef([]);
  const chartRef = useRef(null);
  const wrapRef = useRef(null);
  // Resaltado temporal del día seleccionado con el teclado: se simula un
  // mousemove sobre el gráfico y se oculta solo después de unos segundos.
  const autoHoverTimerRef = useRef(null);
  const autoHoverEventRef = useRef(null);
  const lastHighlightTokenRef = useRef(0);
  // Zoom por selección: al arrastrar sobre el gráfico se hace zoom en ese rango
  // de fechas. Arriba se muestran los controles de zoom y la referencia.
  const [isZoomed, setIsZoomed] = useState(false);
  // Rango visible del zoom (null = historial completo). La media de la
  // variable aislada se recalcula sólo con las mediciones de este rango.
  const [visibleRange, setVisibleRange] = useState(null);
  // Variable activada: se dibuja sola junto a su media. `null` = todas.
  const [focusedSeries, setFocusedSeries] = useState(null);
  const viewportTimerRef = useRef(null);
  // Rango que hay que reponer después de que Apex aplique un cambio de series
  // (al aislar/cambiar de variable el update interno pierde el zoom).
  const pendingZoomRef = useRef(null);
  // Última media dibujada como anotación, para no reescribir el gráfico de más.
  const meanAnnotationKeyRef = useRef(null);
  // Valores actuales para que el callback de Apex (actualizado/zoom) no lea
  // una media vieja de un render anterior.
  const focusedRef = useRef(null);
  const focusedMeanRef = useRef(null);

  const { series, categories, xAnnotations, stageBands, multiMap, actionsByLabel, points, meanSamples, chartStartTs } = useMemo(() => {
    const empty = { series: [], categories: [], xAnnotations: [], stageBands: [], multiMap: new Map(), actionsByLabel: new Map(), points: [], meanSamples: { pH: [], EC: [], Temp: [] }, chartStartTs: null };
    if (!parseDateToTimestamp(plant.birthDate)) return empty;

    // El gráfico muestra el ciclo de cultivo: la última etapa es Lavado de
    // Raíces. Secado y Curado ya no aportan mediciones y sólo agregaban bandas
    // vacías al final del eje.
    const visibleStageRanges = stageRanges.filter(
      (range) => !['Secado', 'Curado', 'Enfrascado'].includes(range.stage)
    );

    // En Germinación no se registran mediciones: el gráfico arranca en la
    // primera etapa posterior (normalmente Vegetativo) y no en el nacimiento.
    const chartStartTs = visibleStageRanges.reduce((earliest, range) => {
      if (range.stage === 'Germinacion' || range.start == null) return earliest;
      return earliest == null || range.start < earliest ? range.start : earliest;
    }, parseDateToTimestamp(plant.inicioVegetativo) ?? null);
    if (chartStartTs == null) return empty;

    const now = new Date();
    const todayTs = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

    // La transición a Secado marca la cosecha, pero ese día todavía es el
    // último día de Lavado de Raíces: el eje llega hasta el día de cosecha.
    // En plantas que siguen en cultivo el eje llega hasta hoy.
    const harvestStartTs = parseDateToTimestamp(plant.inicioSecado);
    const chartEndTs = harvestStartTs != null
      ? Math.min(todayTs, harvestStartTs)
      : todayTs;

    const totalDays = Math.floor((chartEndTs - chartStartTs) / DAY_MS);
    if (totalDays < 0) return empty;

    const rawEntries = [
      ...(plant.irrigations ? Object.values(plant.irrigations) : []),
      ...(plant.logs ? Object.values(plant.logs) : []),
    ]
      .filter((e) => {
        if (!e.date) return false;
        if (
          e.ph === undefined
          && e.phReg === undefined
          && e.ec === undefined
          && e.waterTemp === undefined
        ) return false;
        const ts = parseDateToTimestamp(e.date);
        return ts != null && ts >= chartStartTs;
      })
      .sort((a, b) => (parseDateToTimestamp(a.date) || 0) - (parseDateToTimestamp(b.date) || 0));

    // Muestras reales de cada variable. La media se calcula con una muestra por
    // día (sin interpolar ni repetir valores entre días) y se filtra según el
    // rango visible del zoom. En pH se usa el valor final: si hubo regulación,
    // `phReg`; si no, el pH medido. EC se guarda en mS/cm.
    const meanSamples = { pH: [], EC: [], Temp: [] };
    const addMeanSample = (key, x, value, scale = 1) => {
      if (value == null || value === '') return;
      const n = Number(value);
      if (Number.isFinite(n)) meanSamples[key].push({ x, value: n * scale });
    };

    let lastPh = null;
    let lastEc = null;
    let lastTemp = null;
    const measurementPoints = [];
    // La regulación de pH se guarda en el mismo log del día (`phReg`). Se
    // indexa por fecha para que el punto del día use el valor final y el
    // tooltip pueda mostrar también el pH medido.
    const regulationByDay = new Map();
    // Valores realmente medidos en cada día (el último de cada variable si hay
    // más de un registro). Se usan para la media, sin arrastrar valores de días
    // anteriores ni interpolar huecos.
    const dailyMeasurements = new Map();
    rawEntries.forEach((e) => {
      const ts = parseDateToTimestamp(e.date);
      if (!ts) return;
      if (e.ph !== undefined) lastPh = e.ph;
      if (e.ec !== undefined) lastEc = e.ec;
      if (e.waterTemp !== undefined) lastTemp = e.waterTemp;
      const label = tsToLabel(ts);
      const daily = dailyMeasurements.get(label) || {};
      if (e.time) daily.time = e.time;
      if (e.ph !== undefined) daily.ph = e.ph;
      if (e.ec !== undefined) daily.ec = e.ec;
      if (e.waterTemp !== undefined) daily.waterTemp = e.waterTemp;
      if (e.phReg !== undefined && e.phReg !== null && e.phReg !== '') {
        const phRegValue = Number(e.phReg);
        if (Number.isFinite(phRegValue)) {
          daily.phReg = phRegValue;
          regulationByDay.set(label, { value: phRegValue });
        }
      }
      dailyMeasurements.set(label, daily);
      measurementPoints.push({ ts, label, ph: lastPh, ec: lastEc, temp: lastTemp });
    });

    const cats = [];
    const phArr = [];
    const ecArr = [];
    const tempArr = [];

    // Mapa de mediciones agrupadas por label DD/MM (solo datos del día exacto)
    const measurementsByDay = new Map();
    measurementPoints.forEach((mp) => {
      measurementsByDay.set(mp.label, mp);
    });

    for (let d = 0; d <= totalDays; d++) {
      const label = tsToLabel(chartStartTs + d * DAY_MS);
      cats.push(label);
      const m = measurementsByDay.get(label);
      phArr.push(m?.ph ?? null);
      ecArr.push(m?.ec ?? null);
      tempArr.push(m?.temp ?? null);
    }

    // Una muestra de media por día, con el pH final (regulado si existe) y los
    // valores realmente medidos de las demás variables.
    dailyMeasurements.forEach((m, label) => {
      const dayIndex = cats.indexOf(label);
      if (dayIndex < 0) return;
      const x = dayIndex + 1;
      addMeanSample('pH', x, m.phReg ?? m.ph);
      addMeanSample('EC', x, m.ec);
      addMeanSample('Temp', x, m.waterTemp);
    });

    // Unimos los huecos interpolando entre la última y la próxima medición de cada serie.
    const phData = interpolateGaps(phArr);
    const ecData = interpolateGaps(ecArr);
    const tempData = interpolateGaps(tempArr);

    // La línea de pH muestra el valor regulado si ese día hubo corrección.
    const phDisplay = phData.map((value, d) => regulationByDay.get(cats[d])?.value ?? value);
    // `phArr`/`ecArr` sólo tienen valor en días con algún log: los días sin
    // registro quedan únicamente en la serie punteada. Una regulación de pH
    // también cuenta como registro propio de ese día.
    const phMeasured = phArr.map((value, d) => value != null || regulationByDay.has(cats[d]));
    const split = {
      ph: splitGapSeries(phDisplay, phMeasured),
      ec: splitGapSeries(ecData, ecArr.map((value) => value != null)),
      temp: splitGapSeries(tempData, tempArr.map((value) => value != null)),
    };

    // Puntos de la serie. Cada día aporta un solo punto: el pH final (regulado
    // si ese día hubo corrección) y los valores de las demás variables. La
    // regulación no crea un punto extra en el eje X; se dibuja como un tallo
    // vertical en el mismo día (ver `drawPhRegulations`).
    const points = [];
    const seriesData = {
      ph: { solid: [], dashed: [] },
      ec: { solid: [], dashed: [] },
      temp: { solid: [], dashed: [] },
    };
    for (let d = 0; d <= totalDays; d++) {
      const label = cats[d];
      const x = d + 1;
      const ph = phData[d];
      const phValue = phDisplay[d];
      const regulation = regulationByDay.get(label);
      const phReg = regulation?.value ?? null;
      const daily = dailyMeasurements.get(label);
      const measuredPh = daily?.ph ?? null;
      const time = daily?.time ?? null;
      const ec = ecData[d];
      const temp = tempData[d];
      const hasAny = phValue != null || ph != null || ec != null || temp != null;
      if (!hasAny) continue;

      const base = {
        dayIndex: d,
        label,
        // Días/semana y color de la etapa a la que pertenece este punto, para
        // el header del tooltip.
        stageMeta: getStageMeta(visibleStageRanges, chartStartTs + d * DAY_MS),
        // pH realmente medido en el día (no el valor interpolado de la línea).
        ph: measuredPh,
        // Hora del log del día, la misma que muestra /plantas/:id.
        time,
        ec,
        temp,
        phReg,
      };

      points.push({ ...base, x, y: phValue ?? ph });

      seriesData.ph.solid.push([x, split.ph.solid[d]]);
      seriesData.ph.dashed.push([x, split.ph.dashed[d]]);
      seriesData.ec.solid.push([x, split.ec.solid[d]]);
      seriesData.ec.dashed.push([x, split.ec.dashed[d]]);
      seriesData.temp.solid.push([x, split.temp.solid[d]]);
      seriesData.temp.dashed.push([x, split.temp.dashed[d]]);
    }

    // Cada métrica viaja como dos series: la sólida con lo registrado y, si
    // hay huecos, la punteada con lo interpolado.
    const result = [];
    const metricSeries = [
      { key: 'ph', name: 'pH', color: '#4CAF50' },
      { key: 'ec', name: 'EC', color: '#2196F3' },
      { key: 'temp', name: 'Temp', color: '#E91E63' },
    ];
    metricSeries.forEach(({ key, name, color }) => {
      const solid = seriesData[key].solid;
      if (!solid.some(([, value]) => value != null)) return;
      const dashed = seriesData[key].dashed;
      result.push({
        name,
        data: solid,
        color,
        dashedData: dashed.some(([, value]) => value != null) ? dashed : null,
      });
    });

    // --- Anotaciones ---
    const xAnnot = [];

    // Bandas de etapa. Se dibujan a mano en `handleChartRender` (no como
    // anotaciones de Apex) porque, al hacer zoom dentro de una sola banda,
    // Apex descarta el rectángulo si ambos bordes quedan fuera de la vista.
    const stageBands = [];
    visibleStageRanges.forEach((r) => {
      const startIdx = cats.indexOf(tsToLabel(r.start));
      if (startIdx < 0) return;
      let endIdx = cats.indexOf(tsToLabel(r.end));
      if (endIdx < 0) endIdx = cats.length - 1;
      if (endIdx <= startIdx) return;
      stageBands.push({ start: startIdx + 1, end: endIdx + 1, color: r.color });
    });

    // Líneas de acción agrupadas por fecha (excluyendo logs, cambios de etapa
    // y fotos: las fotos no son una acción del cultivo y no deben aparecer ni
    // como línea ni en el tooltip).
    const dateGroups = new Map();
    timeline.forEach((e) => {
      if (e.type === 'log' || e.type === 'stageChange' || e.type === 'birth' || e.type === 'image') return;
      if (!dateGroups.has(e.date)) dateGroups.set(e.date, []);
      dateGroups.get(e.date).push(e);
    });

    const multiMap = new Map();
    // Acciones por día (las mismas que dibujan las líneas punteadas) para el tooltip.
    const actionsByLabel = new Map();
    dateGroups.forEach((events, date) => {
      const ts = parseDateToTimestamp(date);
      if (!ts) return;
      const lbl = tsToLabel(ts);
      const dayIdx = cats.indexOf(lbl);
      if (dayIdx < 0) return;
      const annoId = `multi-accion-${lbl.replace(/\//g, '-')}`;
      const colors = events.map((e) => e.color);
      if (colors.length > 1) {
        multiMap.set(annoId, colors);
      }
      xAnnot.push({
        id: annoId,
        x: dayIdx + 1,
        borderColor: colors[0],
        borderWidth: ACTION_STROKE_WIDTH,
        strokeDashArray: ACTION_DASH_ARRAY,
        opacity: ACTION_OPACITY,
        label: { text: '' },
      });
      actionsByLabel.set(
        lbl,
        events
          .map((e) => ({
            title: getActionTitle(e),
            color: e.color,
            detail: getActionDetail(e),
            adjustments: getDoseAdjustments(e),
            notes: e.data?.notes || '',
          }))
          .filter((a, idx, arr) => a.title && arr.findIndex((b) => b.title === a.title) === idx),
      );
    });

    return {
      // X numérico (1..N): las anotaciones quedan ancladas a valores y no
      // dependen de que la etiqueta del eje esté visible al hacer zoom.
      series: result,
      categories: cats,
      xAnnotations: xAnnot,
      stageBands,
      multiMap,
      actionsByLabel,
      points,
      meanSamples,
      chartStartTs,
    };
  }, [plant, stageRanges, timeline]);

  // Click/tap sobre el área de trazado: selecciona el día más cercano.
  // El zoom por arrastre se distingue por la distancia recorrida, así que
  // soltar una selección de zoom no navega a un día.
  const clickStartRef = useRef(null);

  const handlePointerDown = useCallback((event) => {
    if (event.button !== 0) return;
    clickStartRef.current = { x: event.clientX, y: event.clientY };
  }, []);

  const handleChartClick = useCallback((event) => {
    const start = clickStartRef.current;
    clickStartRef.current = null;
    if (!onDaySelect || chartStartTs == null || !start) return;
    // El segundo click de un doble click no repite la selección.
    if (event.detail > 1) return;
    // Un arrastre es zoom, no navegación.
    if (Math.hypot(event.clientX - start.x, event.clientY - start.y) > CLICK_DRAG_THRESHOLD) return;
    if (event.target?.closest?.('.apexcharts-tooltip')) return;
    // Los chips de series y los controles de zoom están fuera del canvas.
    if (!event.target?.closest?.('.apexcharts-canvas')) return;

    const chart = chartRef.current?.chart;
    const globals = chart?.w?.globals;
    const svg = wrapRef.current?.querySelector('.apexcharts-svg');
    if (!globals || !svg) return;

    // El SVG puede estar escalado por CSS: se pasa la posición del click al
    // sistema de coordenadas del gráfico antes de mapear al día.
    const rect = svg.getBoundingClientRect();
    const scaleX = globals.svgWidth ? rect.width / globals.svgWidth : 1;
    const scaleY = globals.svgHeight ? rect.height / globals.svgHeight : 1;
    const plotLeft = rect.left + globals.translateX * scaleX;
    const plotTop = rect.top + globals.translateY * scaleY;
    const plotWidth = globals.gridWidth * scaleX;
    const x = event.clientX - plotLeft;
    const y = event.clientY - plotTop;
    // Fuera del gráfico (controles, chips, ejes) no se navega. El borde
    // inferior llega hasta el SVG para incluir las etiquetas de fecha del eje
    // X, que también se pueden clickear.
    if (x < 0 || x > plotWidth || y < 0 || event.clientY > rect.bottom) return;

    const dayIndex = getDayIndexFromX(x, plotWidth, globals.minX, globals.maxX, categories.length);
    if (dayIndex == null) return;

    // chartStartTs está en UTC (mediodía): se arma la fecha local con sus
    // componentes UTC para que el día seleccionado coincida con el eje.
    const day = new Date(chartStartTs + dayIndex * DAY_MS);
    onDaySelect(new Date(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate()));
  }, [categories.length, chartStartTs, onDaySelect]);

  const clearAutoHoverTimer = useCallback(() => {
    if (autoHoverTimerRef.current != null) {
      window.clearTimeout(autoHoverTimerRef.current);
      autoHoverTimerRef.current = null;
    }
  }, []);

  // Oculta el tooltip simulado con un mouseout, igual que si el puntero
  // hubiera salido del gráfico.
  const hideAutoHover = useCallback(() => {
    clearAutoHoverTimer();
    const previous = autoHoverEventRef.current;
    autoHoverEventRef.current = null;
    if (!previous) return;
    const svg = wrapRef.current?.querySelector('.apexcharts-svg');
    if (!svg) return;
    svg.dispatchEvent(new MouseEvent('mouseout', {
      bubbles: true,
      cancelable: true,
      view: window,
      clientX: previous.clientX,
      clientY: previous.clientY,
    }));
  }, [clearAutoHoverTimer]);

  // Si la persona mueve el mouse de verdad sobre el gráfico, el hover natural
  // toma el control y el auto-ocultado deja de correr.
  React.useEffect(() => {
    const node = wrapRef.current;
    if (!node) return undefined;
    const cancelAutoHide = (event) => {
      if (!event.isTrusted) return;
      clearAutoHoverTimer();
      autoHoverEventRef.current = null;
    };
    node.addEventListener('pointermove', cancelAutoHide, true);
    node.addEventListener('pointerdown', cancelAutoHide, true);
    node.addEventListener('wheel', cancelAutoHide, true);
    return () => {
      node.removeEventListener('pointermove', cancelAutoHide, true);
      node.removeEventListener('pointerdown', cancelAutoHide, true);
      node.removeEventListener('wheel', cancelAutoHide, true);
    };
  }, [clearAutoHoverTimer]);

  React.useEffect(() => () => {
    clearAutoHoverTimer();
  }, [clearAutoHoverTimer]);

  // Al navegar con el teclado (←/→, Shift + ↑/↓ o H) el día cambia fuera del
  // gráfico. Se simula un mousemove sobre ese día para que aparezcan el
  // crosshair, los marcadores y el tooltip, y se oculta a los pocos segundos.
  React.useEffect(() => {
    if (!highlightToken || highlightToken === lastHighlightTokenRef.current) return undefined;

    let frame = 0;
    let attempts = 0;
    const show = () => {
      const chart = chartRef.current?.chart;
      const globals = chart?.w?.globals;
      const svg = wrapRef.current?.querySelector('.apexcharts-svg');
      const ready = Boolean(
        chart && globals && svg
        && globals.maxX > globals.minX
        && globals.gridWidth > 0
        && globals.gridHeight > 0
      );

      if (!ready && attempts < 5) {
        attempts += 1;
        frame = window.requestAnimationFrame(show);
        return;
      }

      lastHighlightTokenRef.current = highlightToken;
      if (!ready) return;

      const dayIndex = getDayIndexFromDate(selectedDay, chartStartTs);
      if (dayIndex == null) return;

      const pointIndex = points.findIndex((point) => point.dayIndex === dayIndex);
      if (pointIndex < 0) return;

      const ratio = (dayIndex + 1 - globals.minX) / (globals.maxX - globals.minX);
      if (!(ratio >= 0 && ratio <= 1)) return;

      const rect = svg.getBoundingClientRect();
      if (!(rect.width > 0) || !(rect.height > 0)) return;

      // El SVG puede estar escalado por CSS: se pasa la posición del día al
      // sistema de coordenadas del gráfico, igual que en el click.
      const scaleX = globals.svgWidth ? rect.width / globals.svgWidth : 1;
      const scaleY = globals.svgHeight ? rect.height / globals.svgHeight : 1;
      const plotLeft = rect.left + globals.translateX * scaleX;
      const plotTop = rect.top + globals.translateY * scaleY;
      // La serie sólida tiene null en los días sin log: se usa el primer
      // valor disponible (la punteada cubre justo esos días).
      const pointY = (globals.pointsArray || [])
        .map((seriesPoints) => seriesPoints?.[pointIndex]?.[1])
        .find((value) => Number.isFinite(value));
      const y = Number.isFinite(pointY) ? pointY : globals.gridHeight / 2;
      const clientX = plotLeft + ratio * globals.gridWidth * scaleX;
      const clientY = plotTop + y * scaleY;

      clearAutoHoverTimer();
      autoHoverEventRef.current = { clientX, clientY };
      svg.dispatchEvent(new MouseEvent('mousemove', {
        bubbles: true,
        cancelable: true,
        view: window,
        clientX,
        clientY,
      }));

      autoHoverTimerRef.current = window.setTimeout(() => {
        autoHoverTimerRef.current = null;
        hideAutoHover();
      }, DAY_HIGHLIGHT_DURATION_MS);
    };

    frame = window.requestAnimationFrame(show);
    return () => window.cancelAnimationFrame(frame);
  }, [
    highlightToken,
    selectedDay,
    chartStartTs,
    points,
    clearAutoHoverTimer,
    hideAutoHover,
  ]);

  // Sincronizar el ref con el mapa calculado
  React.useEffect(() => {
    multiActionRef.current = multiMap;
  }, [multiMap]);

  const applyVisibleRange = useCallback((range) => {
    if (viewportTimerRef.current != null) {
      clearTimeout(viewportTimerRef.current);
      viewportTimerRef.current = null;
    }
    setVisibleRange((prev) => (rangesEqual(prev, range) ? prev : range));
  }, []);

  // El zoom dispara muchos eventos mientras se arrastra: la media se recalcula
  // recién cuando el rango queda quieto.
  const scheduleVisibleRange = useCallback((range) => {
    if (viewportTimerRef.current != null) clearTimeout(viewportTimerRef.current);
    viewportTimerRef.current = setTimeout(() => {
      viewportTimerRef.current = null;
      setVisibleRange((prev) => (rangesEqual(prev, range) ? prev : range));
    }, VIEWPORT_MEAN_DEBOUNCE_MS);
  }, []);

  React.useEffect(() => () => {
    if (viewportTimerRef.current != null) clearTimeout(viewportTimerRef.current);
  }, []);

  // Al cambiar de planta se vuelve al modo "todas las variables".
  React.useEffect(() => {
    setFocusedSeries(null);
    applyVisibleRange(null);
    pendingZoomRef.current = null;
  }, [plant?.id, applyVisibleRange]);

  const { focused, visibleSeries } = useMemo(() => {
    const active = focusedSeries ? series.find((s) => s.name === focusedSeries) : null;
    const metrics = active ? [active] : series;
    const chartSeries = [];
    metrics.forEach((metric) => {
      chartSeries.push({ name: metric.name, data: metric.data, color: metric.color });
      if (metric.dashedData) {
        chartSeries.push({
          name: metric.name,
          data: metric.dashedData,
          color: metric.color,
          interpolated: true,
        });
      }
    });
    return {
      focused: active,
      visibleSeries: chartSeries,
    };
  }, [series, focusedSeries]);

  const focusedMean = useMemo(() => {
    if (!focused) return null;
    const samples = meanSamples[focused.name] || [];
    let sum = 0;
    let count = 0;
    samples.forEach((sample) => {
      if (visibleRange && (sample.x < visibleRange.minX || sample.x > visibleRange.maxX)) return;
      sum += sample.value;
      count += 1;
    });
    return count > 0 ? sum / count : null;
  }, [focused, meanSamples, visibleRange]);

  // `updated`/`zoomed` deben ver la media del render actual, no una capturada
  // por un callback viejo de ApexCharts.
  focusedRef.current = focused;
  focusedMeanRef.current = focusedMean;

  const readZoomRange = useCallback(() => {
    const globals = chartRef.current?.chart?.w?.globals;
    return globals?.zoomed
      ? { minX: globals.minX, maxX: globals.maxX }
      : null;
  }, []);

  // Apex pierde el zoom cuando cambian las series/ejes (al aislar una
  // variable). El rango se repone apenas termina ese update interno.
  const applyPendingZoom = useCallback(() => {
    const range = pendingZoomRef.current;
    if (!range) return;
    const chart = chartRef.current?.chart;
    if (!chart) {
      pendingZoomRef.current = null;
      return;
    }
    const globals = chart.w?.globals;
    pendingZoomRef.current = null;
    const currentRange = globals?.zoomed
      ? { minX: globals.minX, maxX: globals.maxX }
      : null;
    if (!rangesEqual(currentRange, range)) chart.zoomX(range.minX, range.maxX);
    setIsZoomed(true);
  }, []);

  const syncFocusZoom = useCallback(() => {
    // Si hay un cambio de foco en vuelo, el gráfico puede estar transitoriamente
    // sin zoom: conservamos el rango pendiente para no perderlo al togglear rápido.
    const range = pendingZoomRef.current || readZoomRange();
    pendingZoomRef.current = range;
    applyVisibleRange(range);
  }, [readZoomRange, applyVisibleRange]);

  const handleToggleFocus = useCallback((name) => {
    syncFocusZoom();
    setFocusedSeries((prev) => (prev === name ? null : name));
  }, [syncFocusZoom]);

  const handleClearFocus = useCallback(() => {
    if (!focusedSeries) return;
    syncFocusZoom();
    setFocusedSeries(null);
  }, [focusedSeries, syncFocusZoom]);

  const fullXMin = 1;
  // El eje termina en el último día: la regulación de pH vive en el mismo x.
  // El mínimo de un día evita un dominio vacío en una planta recién iniciada.
  const fullXMax = Math.max(categories.length, fullXMin + 1);

  // `resetSeries` vuelve a las series iniciales (todas). Al estar aislada una
  // variable hay que reponerla para no salir del foco al resetear el zoom.
  const resetChartZoom = useCallback(() => {
    const chart = chartRef.current?.chart;
    if (!chart) return;
    pendingZoomRef.current = null;
    applyVisibleRange(null);
    chart.resetSeries(true, true);
    if (focused) chart.updateSeries(visibleSeries, false);
    setIsZoomed(false);
  }, [focused, visibleSeries, applyVisibleRange]);

  const handleResetZoom = useCallback(() => {
    if (!isZoomed) return;
    resetChartZoom();
  }, [isZoomed, resetChartZoom]);

  // R restablece el zoom (mismo gesto que el botón "Restablecer zoom").
  // Solo actúa mientras hay zoom aplicado y se ignoran los atajos con
  // modificadores, la escritura en campos y los overlays abiertos.
  React.useEffect(() => {
    if (!isZoomed) return undefined;
    const onKeyDown = (event) => {
      if (event.defaultPrevented || event.repeat) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (String(event.key).toLowerCase() !== 'r') return;
      if (isWizardOpen()) return;
      if (isTypingTarget(event.target) || isTypingTarget(document.activeElement)) return;
      if (document.querySelector(
        '.MuiModal-root, .MuiPopover-root, .MuiPickersPopper-root, .swal2-container, '
        + '[role="dialog"], [role="menu"], [role="listbox"]'
      )) return;
      event.preventDefault();
      handleResetZoom();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isZoomed, handleResetZoom]);

  // Acerca/aleja el zoom alrededor del centro del rango visible.
  const handleZoomStep = useCallback((factor) => {
    const chart = chartRef.current?.chart;
    const globals = chart?.w?.globals;
    if (!chart || !globals) return;
    const { minX, maxX } = globals;
    const span = maxX - minX;
    if (!(span > 0)) return;

    const fullSpan = fullXMax - fullXMin;
    const nextSpan = Math.min(Math.max(span * factor, 2), fullSpan);
    if (nextSpan >= fullSpan - 0.001) {
      resetChartZoom();
      return;
    }

    const center = (minX + maxX) / 2;
    let nextMin = center - nextSpan / 2;
    nextMin = Math.max(fullXMin, Math.min(nextMin, fullXMax - nextSpan));
    chart.zoomX(nextMin, nextMin + nextSpan);
    setIsZoomed(true);
  }, [fullXMax, resetChartZoom]);

  // Bandas de etapa: se dibujan dentro del SVG porque Apex omite las
  // anotaciones cuyo rango queda completamente fuera de la vista al hacer zoom.
  const drawStageBands = useCallback((svg) => {
    const globals = chartRef.current?.chart?.w?.globals;
    const inner = svg?.querySelector('.apexcharts-inner');
    if (!globals || !inner) return;

    inner.querySelectorAll('.lt-stage-bands').forEach((el) => el.remove());

    const bands = stageBandsRef.current || [];
    const { minX, maxX, gridWidth, gridHeight } = globals;
    const span = maxX - minX;
    if (!bands.length || !(span > 0)) return;

    const SVG_NS = 'http://www.w3.org/2000/svg';
    const group = document.createElementNS(SVG_NS, 'g');
    group.setAttribute('class', 'lt-stage-bands');
    const toPx = (value) => ((value - minX) / span) * gridWidth;

    bands.forEach((band) => {
      buildStageBandSegments(band).forEach((segment) => {
        const x1 = Math.max(0, toPx(segment.start));
        const x2 = Math.min(gridWidth, toPx(segment.end));
        if (x2 <= x1) return;
        const rect = document.createElementNS(SVG_NS, 'rect');
        rect.setAttribute('x', String(x1));
        rect.setAttribute('y', '0');
        rect.setAttribute('width', String(x2 - x1));
        rect.setAttribute('height', String(gridHeight));
        rect.setAttribute('fill', band.color);
        rect.setAttribute('fill-opacity', String(STAGE_BAND_OPACITIES[segment.tone]));
        group.appendChild(rect);
      });
    });

    // Debajo de las series (y por encima de la grilla).
    const seriesGroup = inner.querySelector('.apexcharts-plot-series');
    if (seriesGroup) inner.insertBefore(group, seriesGroup);
    else inner.appendChild(group);
  }, []);

  // Regulaciones de pH: viven en el mismo x del día, sin correr el eje. El
  // tallo vertical une el pH medido con el regulado y termina en la línea; no
  // se dibuja un marcador sobre el valor final para no cortar la continuidad
  // de la serie. El punto hueco del extremo marca el pH medido.
  const drawPhRegulations = useCallback((svg) => {
    const globals = chartRef.current?.chart?.w?.globals;
    const inner = svg?.querySelector('.apexcharts-inner');
    if (!globals || !inner) return;

    inner.querySelectorAll('.lt-ph-regulations').forEach((el) => el.remove());

    const regulations = phRegulationsRef.current || [];
    const { minX, maxX, gridWidth, gridHeight } = globals;
    const span = maxX - minX;
    if (!regulations.length || !(span > 0) || !(gridHeight > 0)) return;

    const SVG_NS = 'http://www.w3.org/2000/svg';
    const toPx = (value) => ((value - minX) / span) * gridWidth;
    // El eje de pH está fijo en 4..8 (ver `yaxis` en las opciones), así que la
    // conversión a píxeles es directa y no depende del zoom vertical.
    const toY = (value) => ((8 - value) / 4) * gridHeight;

    const stems = document.createElementNS(SVG_NS, 'g');
    stems.setAttribute('class', 'lt-ph-regulations lt-ph-regulation-stems');
    stems.setAttribute('pointer-events', 'none');
    const markers = document.createElementNS(SVG_NS, 'g');
    markers.setAttribute('class', 'lt-ph-regulations lt-ph-regulation-markers');
    markers.setAttribute('pointer-events', 'none');

    regulations.forEach((point) => {
      const x = toPx(point.x);
      if (x < 0 || x > gridWidth) return;
      const regulated = point.phReg == null || point.phReg === '' ? null : Number(point.phReg);
      if (!Number.isFinite(regulated)) return;
      const regulatedY = toY(regulated);
      if (regulatedY < 0 || regulatedY > gridHeight) return;

      const measured = point.ph == null || point.ph === '' ? null : Number(point.ph);
      const measuredY = Number.isFinite(measured) ? toY(measured) : null;
      if (measuredY != null && measuredY >= 0 && measuredY <= gridHeight) {
        const stem = document.createElementNS(SVG_NS, 'line');
        stem.setAttribute('x1', String(x));
        stem.setAttribute('x2', String(x));
        stem.setAttribute('y1', String(measuredY));
        stem.setAttribute('y2', String(regulatedY));
        stem.setAttribute('stroke', '#4CAF50');
        stem.setAttribute('stroke-width', String(PH_REGULATION_STROKE_WIDTH));
        stem.setAttribute('stroke-dasharray', PH_REGULATION_DASH_ARRAY);
        stem.setAttribute('opacity', String(PH_REGULATION_OPACITY));
        stems.appendChild(stem);

        const measuredDot = document.createElementNS(SVG_NS, 'circle');
        measuredDot.setAttribute('cx', String(x));
        measuredDot.setAttribute('cy', String(measuredY));
        measuredDot.setAttribute('r', String(PH_REGULATION_DOT_RADIUS));
        measuredDot.setAttribute('fill', theme.palette.background.default);
        measuredDot.setAttribute('stroke', PH_REGULATION_DOT_COLOR);
        measuredDot.setAttribute('stroke-width', String(PH_REGULATION_DOT_STROKE_WIDTH));
        measuredDot.setAttribute('opacity', '1');
        markers.appendChild(measuredDot);
      }

    });

    const seriesGroup = inner.querySelector('.apexcharts-plot-series');
    if (seriesGroup) {
      inner.insertBefore(stems, seriesGroup);
      inner.insertBefore(markers, seriesGroup.nextSibling);
    } else {
      inner.appendChild(stems);
      inner.appendChild(markers);
    }
  }, [theme.palette.background.default]);

  // La media vive en una anotación que se actualiza aparte de las opciones de
  // React. Si se pasara por `options`, cada recálculo del zoom resetearía el
  // propio zoom del gráfico.
  const applyMeanAnnotation = useCallback(() => {
    const chart = chartRef.current?.chart;
    if (!chart) return;

    const active = focusedRef.current;
    const mean = focusedMeanRef.current;
    const key = active && mean != null ? `${active.name}:${mean}` : null;
    if (meanAnnotationKeyRef.current === key) return;
    meanAnnotationKeyRef.current = key;

    const yaxis = active && mean != null
      ? [buildMeanAnnotation(
        active.name,
        mean,
        active.color,
        theme.palette.background.default,
        // Los ejes flotan dentro del gráfico: la etiqueta de la media se
        // corre para no quedar encima de los valores de pH/Temp.
        active.name === 'pH' || active.name === 'Temp' ? 34 : 8
      )]
      : [];
    // No sobreescribir `initialConfig`: resetSeries/zoomX lo usan para
    // restaurar ejes y series.
    chart.updateOptions({ annotations: { yaxis } }, false, false, true, false);
  }, [theme.palette.background.default]);

  const handleZoomEvent = useCallback((chartContext) => {
    const globals = chartContext?.w?.globals;
    const zoomed = !!globals?.zoomed;
    setIsZoomed(zoomed);
    scheduleVisibleRange(zoomed ? { minX: globals.minX, maxX: globals.maxX } : null);
  }, [scheduleVisibleRange]);

  // Manipulación post-render: bandas de etapa y líneas de multi-acción.
  const handleChartRender = useCallback(() => {
    const svg = wrapRef.current?.querySelector('.apexcharts-svg');
    if (!svg) return;

    drawStageBands(svg);
    drawPhRegulations(svg);

    // Los ejes flotan dentro del trazado, pero Apex los inserta antes del área
    // de series: al final del SVG quedan por encima de líneas y bandas, y sus
    // etiquetas no se pierden cuando una serie las cruza.
    svg.querySelectorAll('.apexcharts-yaxis').forEach((axis) => svg.appendChild(axis));

    const multiMap = multiActionRef.current;
    const annotGroup = multiMap?.size
      ? svg.querySelector('.apexcharts-xaxis-annotations')
      : null;

    if (annotGroup) {
      // Limpiar clones previos y restaurar líneas originales ocultas
      annotGroup.querySelectorAll('[data-multi-clone="true"]').forEach((el) => el.remove());
      multiMap.forEach((_, annoId) => {
        const orig = annotGroup.querySelector(`line.${annoId}`);
        if (orig) orig.style.display = '';
      });

      const SVG_NS = 'http://www.w3.org/2000/svg';
      const gridWidth = chartRef.current?.chart?.w?.globals?.gridWidth;

      // Mismo remate y opacidad para las acciones de un solo color.
      annotGroup.querySelectorAll('line[class*="multi-accion-"]').forEach((line) => {
        line.setAttribute('stroke-linecap', 'round');
        line.setAttribute('opacity', String(ACTION_OPACITY));
      });

      multiMap.forEach((colors, annoId) => {
        const line = annotGroup.querySelector(`line.${annoId}`);
        if (!line) return;

        const y1 = parseFloat(line.getAttribute('y1')) || 0;
        const y2 = parseFloat(line.getAttribute('y2')) || 0;
        const baseX1 = parseFloat(line.getAttribute('x1')) || 0;
        const baseX2 = parseFloat(line.getAttribute('x2')) || 0;
        const dashArray = line.getAttribute('stroke-dasharray') || String(ACTION_DASH_ARRAY);
        if (y2 - y1 <= 0) return;

        // Ocultar la línea original
        line.style.display = 'none';

        // Con varias acciones el mismo día se dibuja una línea completa por
        // color, corrida unos píxeles: antes se partía el alto en tramos y
        // ambos colores quedaban medio tapados y apagados.
        colors.forEach((color, i) => {
          const offset = (i - (colors.length - 1) / 2) * ACTION_COLOR_GAP_PX;
          const clampX = (value) => (
            Number.isFinite(gridWidth) && gridWidth > 0
              ? Math.min(gridWidth, Math.max(0, value))
              : value
          );
          const seg = document.createElementNS(SVG_NS, 'line');
          seg.setAttribute('x1', String(clampX(baseX1 + offset)));
          seg.setAttribute('x2', String(clampX(baseX2 + offset)));
          seg.setAttribute('y1', String(y1));
          seg.setAttribute('y2', String(y2));
          seg.setAttribute('stroke', color);
          seg.setAttribute('stroke-dasharray', dashArray);
          seg.setAttribute('stroke-width', String(ACTION_STROKE_WIDTH));
          seg.setAttribute('stroke-linecap', 'round');
          seg.setAttribute('opacity', String(ACTION_OPACITY));
          seg.setAttribute('data-multi-clone', 'true');
          annotGroup.appendChild(seg);
        });
      });
    }

    applyPendingZoom();
    applyMeanAnnotation();
  }, [drawStageBands, drawPhRegulations, applyPendingZoom, applyMeanAnnotation]);

  // La media cambia después de soltar el zoom (no hay update de opciones del
  // gráfico), así que hay que refrescar la anotación por efecto.
  React.useEffect(() => {
    applyMeanAnnotation();
  }, [focused, focusedMean, applyMeanAnnotation]);

  // Mantiene las bandas sincronizadas con los datos y las vuelve a dibujar
  // cuando cambian (o cuando el gráfico recién se montó).
  React.useEffect(() => {
    stageBandsRef.current = stageBands;
    if (chartRef.current?.chart) handleChartRender();
  }, [stageBands, handleChartRender]);

  // Las regulaciones sólo se muestran con pH visible: al aislar otra variable
  // se ocultan (y el eje de pH deja de existir).
  React.useEffect(() => {
    phRegulationsRef.current = !focusedSeries || focusedSeries === 'pH'
      ? points.filter((point) => point.phReg != null)
      : [];
    if (chartRef.current?.chart) handleChartRender();
  }, [points, focusedSeries, handleChartRender]);

  // Al redimensionar cambia la escala de píxeles: se redibujan las bandas.
  React.useEffect(() => {
    const node = wrapRef.current;
    if (!node || typeof ResizeObserver === 'undefined') return undefined;
    let frame = 0;
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => handleChartRender());
    });
    observer.observe(node);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [handleChartRender]);

  const options = useMemo(() => {
    const yaxes = [];
    const hasPh = visibleSeries.some((s) => s.name === 'pH');
    const hasEc = visibleSeries.some((s) => s.name === 'EC');
    const hasTemp = visibleSeries.some((s) => s.name === 'Temp');

    if (hasPh) {
      yaxes.push({
        seriesName: 'pH',
        min: 4, max: 8, tickAmount: 4,
        floating: true,
        labels: { show: false },
        axisBorder: { show: false },
        axisTicks: { show: false },
      });
    }
    if (hasEc) {
      // La EC real va ~0.7-1.4 mS/cm. Se escala con los datos del gráfico y un
      // margen, con un rango mínimo para que una serie casi plana no se
      // amplifique de más.
      const ecSeries = series.find((entry) => entry.name === 'EC');
      const ecValues = ecSeries
        ? [...ecSeries.data, ...(ecSeries.dashedData || [])]
          .map(([, value]) => Number(value))
          .filter((value) => Number.isFinite(value))
        : [];
      let ecMin = 0.5;
      let ecMax = 1.5;
      if (ecValues.length > 0) {
        const dataMin = Math.min(...ecValues);
        const dataMax = Math.max(...ecValues);
        const padding = Math.max((dataMax - dataMin) * 0.15, 0.1);
        ecMin = Math.max(0, dataMin - padding);
        ecMax = dataMax + padding;
        if (ecMax - ecMin < 0.5) {
          const center = (ecMin + ecMax) / 2;
          ecMin = Math.max(0, center - 0.25);
          ecMax = center + 0.25;
        }
      }
      yaxes.push({
        seriesName: 'EC',
        opposite: true,
        floating: true,
        min: ecMin,
        max: ecMax,
        labels: { show: false },
        axisBorder: { show: false },
        axisTicks: { show: false },
      });
    }
    if (hasTemp) {
      yaxes.push({
        seriesName: 'Temp',
        min: 10, max: 35, tickAmount: 5,
        floating: true,
        labels: { show: false },
        axisBorder: { show: false },
        axisTicks: { show: false },
      });
    }

    // ~10 ticks; para historiales de menos de 10 días, uno por día.
    const xTickAmount = Math.min(Math.max(categories.length - 1, 1), 10);

    return {
      chart: {
        type: 'line',
        height: isDesktop ? 350 : 250,
        toolbar: { show: false },
        animations: { enabled: !skipEnterOnMount },
        // Arrastrar sobre el gráfico selecciona un rango de fechas y hace zoom.
        // En mobile queda desactivado para no secuestrar el scroll vertical.
        zoom: {
          enabled: isDesktop,
          type: 'x',
          autoScaleYaxis: false,
          zoomedArea: {
            fill: { color: theme.palette.primary.main, opacity: 0.18 },
            stroke: { color: theme.palette.primary.light, opacity: 0.7, width: 1 },
          },
        },
        foreColor: theme.palette.text.secondary,
        fontFamily: theme.typography.fontFamily,
        background: 'transparent',
        events: {
          mounted: handleChartRender,
          updated: handleChartRender,
          zoomed: handleZoomEvent,
          scrolled: handleZoomEvent,
        },
      },
      // Curva suave que pasa por cada punto medido: las puntas de pH/EC/temp
      // quedan redondeadas en vez de formar picos rectos. Los tramos sin
      // log se dibujan como un hilo punteado fino para no confundirlos con
      // mediciones reales.
      stroke: {
        width: visibleSeries.map((s) => (s.interpolated ? INTERPOLATED_STROKE_WIDTH : SOLID_STROKE_WIDTH)),
        curve: 'smooth',
        dashArray: visibleSeries.map((s) => (s.interpolated ? INTERPOLATED_DASH_ARRAY : 0)),
      },
      // `markers.size` debe quedar en 0 (marcadores dinámicos solo al pasar el
      // mouse). ApexCharts interpreta un array en `markers.size` como tamaño por
      // *serie*, no por punto; si hay marcadores fijos, posiciona el tooltip
      // leyendo el marcador del índice activo y, cuando ese punto no tiene
      // marcador (extremos sin medición), el tooltip queda clavado arriba.
      // `showNullDataPoints: false` evita los puntitos al inicio de cada tramo
      // cortado por un día sin log: el hueco se ve sólo como línea.
      markers: { size: 0, strokeWidth: 0, showNullDataPoints: false },
      grid: {
        // La grilla horizontal es sólo referencia: sólida y muy tenue para que
        // no compita con los tramos punteados que sí significan algo.
        borderColor: alpha(theme.palette.text.primary, 0.08),
        strokeDashArray: 0,
        // Espacio en píxeles para que el anillo del primer/último día no se
        // corte contra el borde. No se extiende el dominio del eje.
        padding: { left: 10, right: 10 },
      },
      xaxis: {
        // Eje numérico (1..N) en vez de categorías: así las anotaciones
        // (bandas de etapa y líneas de acciones) se anclan a valores y no se
        // descolocan ni desaparecen al hacer zoom.
        type: 'numeric',
        // Sin esto Apex toma como inicio el primer punto con medición y se
        // comen los días previos (cambio de etapa, riegos sin log). El
        // historial arranca en la primera etapa registrada (sin Germinación)
        // y termina en el último día de Lavado de Raíces (o hoy si la planta
        // sigue en cultivo).
        min: fullXMin,
        max: fullXMax,
        // Crosshair del hover, fino y sólido.
        crosshairs: {
          show: true,
          width: 1,
          position: 'back',
          opacity: 0.45,
          stroke: {
            color: theme.palette.text.secondary,
            width: 1,
            dashArray: 0,
          },
        },
        labels: {
          style: { fontSize: '10px' },
          // Los ticks son numéricos y pueden caer entre días: se redondean al
          // día más cercano. Con zoom, si quedan a menos de un día de
          // distancia, se oculta uno de cada dos para no repetir la fecha.
          formatter: (value) => {
            const globals = chartRef.current?.chart?.w?.globals;
            const visibleSpan = globals
              ? Math.abs(globals.maxX - globals.minX)
              : categories.length - 1;
            const step = visibleSpan / xTickAmount;
            const index = Math.round(value) - 1;
            const label = categories[index] ?? '';
            if (!label) return '';
            if (step < 1 && index === Math.round(value - step) - 1) return '';
            return label;
          },
        },
        tickAmount: xTickAmount,
      },
      yaxis: yaxes.length > 0 ? yaxes : [
        { min: 4, max: 8, tickAmount: 4, labels: { show: false } },
      ],
      colors: visibleSeries.map((s) => s.color),
      tooltip: {
        shared: true,
        intersect: false,
        followCursor: true,
        theme: undefined,
        // Sin el recuadro de fecha en el eje X: el tooltip propio ya muestra
        // la fecha y si el punto es medición o regulación.
        x: { show: false },
        // Tooltip propio: fecha arriba, las 4 medidas y, debajo, las acciones
        // del día (solo si hubo). Se usa `custom` porque ApexCharts no permite
        // agregar bloques extra debajo de las series.
        custom: ({ dataPointIndex }) => {
          const point = points[dataPointIndex];
          if (!point) return '';

          const label = point.label;
          // La regulación pertenece al mismo punto del día. Si hay una
          // variable aislada distinta de pH, no se muestra como regulación.
          const hasRegulation = point.phReg != null
            && (!focusedSeries || focusedSeries === 'pH');
          const actions = actionsByLabel.get(label) || [];

          const metricRows = [
            { name: 'pH', value: point.y, color: '#4CAF50' },
            { name: 'EC', value: point.ec, color: '#2196F3' },
            { name: 'Temp', value: point.temp, color: '#E91E63' },
          ];
          const renderRow = (row) => `
            <div class="lt-tt-row">
              <span class="lt-tt-dot" style="background-color:${row.color}"></span>
              <span class="lt-tt-name">${row.name}:</span>
              <span class="lt-tt-value">${formatSeriesValue(row.name, row.value)}</span>
            </div>`;

          // En la regulación se muestra el pH corregido, el medido antes de
          // corregir y el resto de las mediciones del día (EC/Temp). En una
          // medición normal se muestran sólo las variables visibles.
          const otherMetricRows = metricRows
            .filter((row) => row.name !== 'pH' && row.value != null && (!focusedSeries || row.name === focusedSeries))
            .map(renderRow)
            .join('');
          const rows = hasRegulation
            ? `
            <div class="lt-tt-row">
              <span class="lt-tt-dot" style="background-color:#4CAF50"></span>
              <span class="lt-tt-name">pH regulado:</span>
              <span class="lt-tt-value">${formatSeriesValue('pH', point.phReg)}</span>
            </div>
            ${point.ph != null ? `
            <div class="lt-tt-row">
              <span class="lt-tt-dot" style="background-color:#4CAF50;opacity:0.35"></span>
              <span class="lt-tt-name">pH medido:</span>
              <span class="lt-tt-value">${formatSeriesValue('pH', point.ph)}</span>
            </div>` : ''}
            ${otherMetricRows}`
            : metricRows
                .filter((row) => row.value != null && (!focusedSeries || row.name === focusedSeries))
                .map(renderRow)
                .join('');

          // Header del tooltip: la fecha es el dato principal y los días/semana
          // de la etapa quedan a la derecha, con el color de esa etapa. Durante
          // el Lavado se agrega a la izquierda el contador de Floración, que
          // sigue sumando hasta la cosecha. Debajo va el tiempo transcurrido en
          // gris, como la hora del día. En las regulaciones el aviso con su hora
          // va en una línea secundaria.
          const stageLabels = point.stageMeta?.stages || [];
          const stagesMarkup = stageLabels.map((meta) => {
            const stageTextColor = meta.color ? lighten(meta.color, 0.35) : null;
            return `<span class="lt-tt-title-meta"${stageTextColor ? ` style="color:${stageTextColor}"` : ''}>${escapeHtml(meta.label)}</span>`;
          }).join('');
          const daysAgoLabel = getDaysAgoLabel(chartStartTs + point.dayIndex * DAY_MS);
          const title = `
            <div class="lt-tt-title-main">
              <div class="lt-tt-title-left">
                <span class="lt-tt-title-date">${escapeHtml(label)}</span>
                ${point.time ? `<span class="lt-tt-title-time">${escapeHtml(point.time)}</span>` : ''}
              </div>
              <div class="lt-tt-title-right">
                ${stagesMarkup ? `<div class="lt-tt-title-stages">${stagesMarkup}</div>` : ''}
                ${daysAgoLabel ? `<span class="lt-tt-title-relative">${escapeHtml(daysAgoLabel)}</span>` : ''}
              </div>
            </div>`;

          const actionsBlock = actions.length ? `
            <div class="lt-tt-actions">
              <div class="lt-tt-actions-title">Acciones</div>
              ${actions.map((a) => `
                <div class="lt-tt-action">
                  <div class="lt-tt-action-head">
                    <span class="lt-tt-dot" style="background-color:${a.color}"></span>
                    <span class="lt-tt-action-name">${escapeHtml(a.title)}</span>
                  </div>
                  ${a.detail ? `<div class="lt-tt-action-detail">${escapeHtml(a.detail)}</div>` : ''}
                  ${a.adjustments?.length ? `
                    <div class="lt-tt-adjustments">
                      <div class="lt-tt-adjustments-title">Dosis ajustadas</div>
                      ${a.adjustments.map((adj) => `
                        <div class="lt-tt-adjustment">
                          <span class="lt-tt-adjustment-name">${escapeHtml(adj.name)}:</span>
                          <span class="lt-tt-adjustment-original">${escapeHtml(formatDose(adj.originalDose))}</span>
                          <span class="lt-tt-adjustment-arrow">→</span>
                          <span class="lt-tt-adjustment-applied">${escapeHtml(formatDose(adj.appliedDose))} ml/L</span>
                          <span class="lt-tt-adjustment-pct">(${escapeHtml(adj.dosePercent)}%)</span>
                        </div>`).join('')}
                    </div>` : ''}
                  ${a.notes ? `<div class="lt-tt-action-notes">${escapeHtml(a.notes)}</div>` : ''}
                </div>`).join('')}
            </div>` : '';

          return `
            <div class="lt-tt-title">${title}</div>
            <div class="lt-tt-body">${rows}</div>
            ${actionsBlock}`;
        },
      },
      legend: { show: false },
      annotations: { xaxis: xAnnotations },
    };
  }, [
    categories,
    visibleSeries,
    series,
    xAnnotations,
    actionsByLabel,
    theme,
    isDesktop,
    handleChartRender,
    handleZoomEvent,
    points,
    chartStartTs,
    focusedSeries,
    fullXMin,
    fullXMax,
    skipEnterOnMount,
  ]);

  if (series.length === 0) {
    return null;
  }

  return (
    <Box
      ref={wrapRef}
      onPointerDown={handlePointerDown}
      onClick={handleChartClick}
      sx={{
      mt: isDesktop ? 1 : 0.5,
      width: '100%',
      // En mobile no hay zoom por arrastre: el puntero indica que el gráfico
      // se puede tocar para abrir un día. En desktop se respeta el crosshair
      // que ApexCharts usa para la selección de zoom.
      '& .apexcharts-inner': { cursor: isDesktop ? undefined : 'pointer' },
      '& .apexcharts-tooltip': {
        background: `${theme.palette.background.default} !important`,
        color: `${theme.palette.text.primary} !important`,
        border: `1px solid ${theme.palette.divider} !important`,
        borderRadius: '8px !important',
        boxShadow: '0 4px 12px rgba(0,0,0,0.15) !important',
      },
      // Tooltip propio (ver `tooltip.custom`)
      '& .lt-tt-title': {
        px: 1.25,
        py: 0.75,
        mb: 0.5,
        bgcolor: 'background.paper',
        borderBottom: `1px solid ${theme.palette.divider}`,
      },
      '& .lt-tt-title-main': {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 1.25,
      },
      '& .lt-tt-title-left': {
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'flex-start',
        gap: 0.25,
        minWidth: 0,
      },
      '& .lt-tt-title-right': {
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'flex-end',
        gap: 0.25,
        flexShrink: 0,
      },
      // Floración y Lavado comparten la fila superior del header. Se alinean
      // por línea base para que los dos contadores se lean como una secuencia.
      '& .lt-tt-title-stages': {
        display: 'flex',
        alignItems: 'baseline',
        justifyContent: 'flex-end',
        gap: 0.75,
        flexShrink: 0,
      },
      '& .lt-tt-title-date': {
        fontSize: '0.84rem',
        fontWeight: 700,
        letterSpacing: 0.2,
        lineHeight: 1.2,
        color: theme.palette.text.primary,
        fontVariantNumeric: 'tabular-nums',
      },
      '& .lt-tt-title-time': {
        fontSize: '0.72rem',
        fontWeight: 700,
        letterSpacing: 0.4,
        lineHeight: 1.2,
        color: theme.palette.text.secondary,
        fontVariantNumeric: 'tabular-nums',
      },
      '& .lt-tt-title-meta': {
        flexShrink: 0,
        fontSize: '0.84rem',
        fontWeight: 800,
        letterSpacing: 0.5,
        lineHeight: 1.2,
        fontVariantNumeric: 'tabular-nums',
      },
      '& .lt-tt-title-relative': {
        fontSize: '0.72rem',
        fontWeight: 700,
        letterSpacing: 0.4,
        lineHeight: 1.2,
        color: theme.palette.text.secondary,
        fontVariantNumeric: 'tabular-nums',
      },
      '& .lt-tt-body': {
        px: 1.25,
        pb: 0.75,
      },
      '& .lt-tt-row': {
        display: 'flex',
        alignItems: 'center',
        gap: 0.75,
        py: 0.25,
        fontSize: '0.78rem',
        lineHeight: 1.4,
      },
      '& .lt-tt-dot': {
        width: 8,
        height: 8,
        borderRadius: '50%',
        flexShrink: 0,
      },
      '& .lt-tt-name': {
        color: theme.palette.text.secondary,
        fontWeight: 500,
      },
      '& .lt-tt-value': {
        color: theme.palette.text.primary,
        fontWeight: 600,
      },
      '& .lt-tt-actions': {
        mt: 0.25,
        px: 1.25,
        py: 0.75,
        borderTop: `1px dashed ${theme.palette.divider}`,
        bgcolor: alpha(theme.palette.text.primary, 0.04),
        display: 'flex',
        flexDirection: 'column',
        gap: 0.5,
        maxWidth: 240,
      },
      '& .lt-tt-actions-title': {
        fontSize: '0.6rem',
        fontWeight: 700,
        letterSpacing: 0.8,
        textTransform: 'uppercase',
        color: theme.palette.text.secondary,
      },
      '& .lt-tt-action': {
        display: 'flex',
        flexDirection: 'column',
        gap: 0.25,
      },
      '& .lt-tt-action-head': {
        display: 'flex',
        alignItems: 'center',
        gap: 0.75,
      },
      '& .lt-tt-action-name': {
        fontSize: '0.74rem',
        fontWeight: 700,
        color: theme.palette.text.primary,
      },
      '& .lt-tt-action-detail': {
        pl: '14px',
        fontSize: '0.72rem',
        fontWeight: 600,
        lineHeight: 1.4,
        color: theme.palette.text.secondary,
        whiteSpace: 'normal',
      },
      '& .lt-tt-adjustments': {
        mt: 0.5,
        pl: '14px',
        display: 'flex',
        flexDirection: 'column',
        gap: 0.25,
      },
      '& .lt-tt-adjustments-title': {
        fontSize: '0.58rem',
        fontWeight: 700,
        letterSpacing: 0.6,
        textTransform: 'uppercase',
        color: theme.palette.text.secondary,
      },
      '& .lt-tt-adjustment': {
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'baseline',
        gap: 0.4,
        fontSize: '0.68rem',
        lineHeight: 1.35,
        color: theme.palette.text.secondary,
      },
      '& .lt-tt-adjustment-name': {
        fontWeight: 600,
        color: theme.palette.text.primary,
      },
      '& .lt-tt-adjustment-original': {
        color: alpha(theme.palette.text.primary, 0.45),
        textDecoration: 'line-through',
      },
      '& .lt-tt-adjustment-applied': {
        fontWeight: 600,
        color: theme.palette.text.primary,
      },
      '& .lt-tt-adjustment-pct': {
        fontWeight: 700,
        color: '#4dd0e1',
      },
      '& .lt-tt-action-notes': {
        pl: '14px',
        fontSize: '0.72rem',
        fontWeight: 600,
        fontStyle: 'italic',
        lineHeight: 1.4,
        color: alpha(theme.palette.text.primary, 0.85),
        whiteSpace: 'normal',
        display: '-webkit-box',
        WebkitLineClamp: 3,
        WebkitBoxOrient: 'vertical',
        overflow: 'hidden',
      },
    }}>
      {/* Controles del gráfico + filtro de series */}
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 1.25,
          mb: 1,
        }}
      >
        <Box
          role="group"
          aria-label="Variables del gráfico"
          sx={{
            display: 'flex',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 0.5,
            minWidth: 0,
          }}
        >
          <Tooltip title="Mostrar todas las variables">
            <Box
              role="button"
              tabIndex={0}
              aria-pressed={!focusedSeries}
              aria-label="Mostrar todas las variables"
              onClick={handleClearFocus}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  handleClearFocus();
                }
              }}
              sx={{
                display: 'inline-flex',
                alignItems: 'center',
                minHeight: 30,
                px: 1,
                py: 0.5,
                borderRadius: '999px',
                border: '1px solid',
                borderColor: focusedSeries
                  ? alpha(theme.palette.text.primary, 0.12)
                  : alpha(theme.palette.text.primary, 0.18),
                bgcolor: focusedSeries
                  ? alpha(theme.palette.text.primary, 0.02)
                  : alpha(theme.palette.text.primary, 0.07),
                cursor: 'pointer',
                userSelect: 'none',
                transition: 'background-color 140ms ease, border-color 140ms ease, color 140ms ease',
                '&:hover': { bgcolor: alpha(theme.palette.text.primary, 0.06) },
                '&:focus-visible': {
                  outline: `2px solid ${alpha(theme.palette.text.primary, 0.4)}`,
                  outlineOffset: 2,
                },
              }}
            >
              <Typography
                variant="caption"
                sx={{
                  fontSize: '0.74rem',
                  fontWeight: 700,
                  lineHeight: 1,
                  color: focusedSeries ? 'text.secondary' : 'text.primary',
                }}
              >
                Todas
              </Typography>
            </Box>
          </Tooltip>

          {series.map((s) => {
            const active = focusedSeries === s.name;
            const dimmed = focusedSeries && !active;
            return (
              <Tooltip
                key={s.name}
                title={active
                  ? `${focusedMean != null ? 'Media del período visible' : 'Variable aislada'} · Mostrar todas`
                  : `Ver solo ${s.name}`}
              >
                <Box
                  role="button"
                  tabIndex={0}
                  aria-pressed={active}
                  aria-label={active ? `Mostrar todas (${s.name} activa)` : `Ver solo ${s.name}`}
                  onClick={() => handleToggleFocus(s.name)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      handleToggleFocus(s.name);
                    }
                  }}
                  sx={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 0.75,
                    minHeight: 30,
                    px: 1,
                    py: 0.5,
                    borderRadius: '999px',
                    border: '1px solid',
                    borderColor: active ? alpha(s.color, 0.5) : 'transparent',
                    bgcolor: active ? alpha(s.color, 0.12) : 'transparent',
                    cursor: 'pointer',
                    userSelect: 'none',
                    opacity: dimmed ? 0.48 : 1,
                    transition: 'opacity 140ms ease, background-color 140ms ease, border-color 140ms ease',
                    '&:hover': {
                      bgcolor: active
                        ? alpha(s.color, 0.17)
                        : alpha(theme.palette.text.primary, 0.05),
                    },
                    '&:focus-visible': {
                      outline: `2px solid ${alpha(s.color, 0.6)}`,
                      outlineOffset: 2,
                    },
                  }}
                >
                  <Box
                    sx={{
                      width: 8,
                      height: 8,
                      borderRadius: '50%',
                      bgcolor: s.color,
                      boxShadow: active ? `0 0 0 3px ${alpha(s.color, 0.16)}` : 'none',
                      flexShrink: 0,
                      transition: 'box-shadow 140ms ease',
                    }}
                  />
                  <Typography
                    variant="caption"
                    sx={{
                      fontSize: '0.76rem',
                      fontWeight: active ? 700 : 600,
                      lineHeight: 1,
                      color: active ? 'text.primary' : 'text.secondary',
                    }}
                  >
                    {s.name}
                  </Typography>
                  {active && focusedMean != null && (
                    <Box
                      component="span"
                      sx={{
                        display: 'inline-flex',
                        alignItems: 'baseline',
                        gap: 0.35,
                        pl: 0.75,
                        ml: 0.1,
                        borderLeft: `1px solid ${alpha(s.color, 0.35)}`,
                        whiteSpace: 'nowrap',
                      }}
                    >
                      <Typography
                        component="span"
                        sx={{ fontSize: '0.6rem', fontWeight: 600, lineHeight: 1, color: 'text.secondary' }}
                      >
                        media
                      </Typography>
                      <Typography
                        component="span"
                        sx={{ fontSize: '0.71rem', fontWeight: 800, lineHeight: 1, color: alpha(s.color, 0.95) }}
                      >
                        {formatMean(s.name, focusedMean)}
                      </Typography>
                    </Box>
                  )}
                </Box>
              </Tooltip>
            );
          })}
        </Box>

        {isDesktop && (
          <Box
            role="group"
            aria-label="Zoom del gráfico"
            sx={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 0.25,
              p: 0.375,
              borderRadius: 2,
              border: '1px solid',
              borderColor: 'divider',
              bgcolor: alpha(theme.palette.text.primary, 0.035),
              flexShrink: 0,
            }}
          >
            <Tooltip title="Alejar">
              <span style={{ display: 'inline-flex' }}>
                <IconButton
                  size="small"
                  disabled={!isZoomed}
                  onClick={() => handleZoomStep(1.7)}
                  aria-label="Alejar"
                  sx={{
                    width: 30,
                    height: 30,
                    borderRadius: 1.5,
                    color: 'text.secondary',
                    '&:hover': {
                      bgcolor: alpha(theme.palette.text.primary, 0.07),
                      color: 'text.primary',
                    },
                    '&.Mui-disabled': { color: alpha(theme.palette.text.primary, 0.22) },
                  }}
                >
                  <ZoomOutIcon sx={{ fontSize: 18 }} />
                </IconButton>
              </span>
            </Tooltip>
            <Tooltip title="Acercar">
              <span style={{ display: 'inline-flex' }}>
                <IconButton
                  size="small"
                  onClick={() => handleZoomStep(0.6)}
                  aria-label="Acercar"
                  sx={{
                    width: 30,
                    height: 30,
                    borderRadius: 1.5,
                    color: 'text.secondary',
                    '&:hover': {
                      bgcolor: alpha(theme.palette.text.primary, 0.07),
                      color: 'text.primary',
                    },
                  }}
                >
                  <ZoomInIcon sx={{ fontSize: 18 }} />
                </IconButton>
              </span>
            </Tooltip>
            <Box sx={{ width: '1px', height: 16, bgcolor: 'divider', mx: 0.25 }} />
            <Tooltip title="Restablecer zoom (R)">
              <span style={{ display: 'inline-flex' }}>
                <IconButton
                  size="small"
                  disabled={!isZoomed}
                  onClick={handleResetZoom}
                  aria-label="Restablecer zoom"
                  aria-keyshortcuts="R"
                  sx={{
                    width: 30,
                    height: 30,
                    borderRadius: 1.5,
                    color: 'text.secondary',
                    '&:hover': {
                      bgcolor: alpha(theme.palette.text.primary, 0.07),
                      color: 'text.primary',
                    },
                    '&.Mui-disabled': { color: alpha(theme.palette.text.primary, 0.22) },
                  }}
                >
                  <RestartAltIcon sx={{ fontSize: 18 }} />
                </IconButton>
              </span>
            </Tooltip>
          </Box>
        )}
      </Box>

      <Chart ref={chartRef} options={options} series={visibleSeries} type="line" height={isDesktop ? 350 : 250} />
    </Box>
  );
};

export default PlantEvolutionChart;
