import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Box,
  Paper,
  Typography,
  IconButton,
  Chip,
  Divider,
  Tooltip,
  Menu,
  MenuItem,
  ListItemIcon,
  ListItemText,
  alpha,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import PhotoCameraOutlinedIcon from '@mui/icons-material/PhotoCameraOutlined';
import ZoomInIcon from '@mui/icons-material/ZoomIn';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import AccessTimeIcon from '@mui/icons-material/AccessTime';
import FlashOnIcon from '@mui/icons-material/FlashOn';
import WaterDropIcon from '@mui/icons-material/WaterDrop';
import BugReportIcon from '@mui/icons-material/BugReport';
import SpaIcon from '@mui/icons-material/Spa';
import ContentCutIcon from '@mui/icons-material/ContentCut';
import SwapHorizIcon from '@mui/icons-material/SwapHoriz';
import ArchiveOutlinedIcon from '@mui/icons-material/ArchiveOutlined';
import DescriptionOutlinedIcon from '@mui/icons-material/DescriptionOutlined';
import MonitorWeightIcon from '@mui/icons-material/MonitorWeight';
import MeetingRoomOutlinedIcon from '@mui/icons-material/MeetingRoomOutlined';
import {
  PageContainer,
  CardHeader,
  AnimatedValue,
  AnimatedSwap,
  ActionTile,
  CrossfadeImage,
} from '../../design-system';
import {
  STAGES_ORDER,
  STAGE_PALETTE,
  PHOTO_SHOTS,
  formatDayLabel,
  getStageActionLabel,
  getStageCounterDays,
  getStageIcon,
  getStageProgress,
  getHarvestWeightAction,
  isArchiveStageAction,
  isHarvestedPlant,
  getDayPhotoSlots,
  getPhotoShotsForStage,
  getProfilePhotoDate,
  parseDateToTimestamp,
} from './plantsHelpers';
import { FoliarReminderBanner, DryingLifeBar } from './PlantShared';
import PlantEvolutionChart from './PlantEvolutionChart';
import PlantDayActivityCard from './PlantDayActivityCard';
import WeekStrip, { getDayKey } from './WeekStrip';
import { APPBAR_SPACE } from '../../design-system/layoutTokens';

// El cultivo termina en Lavado: Secado/Curado son post-cosecha y no forman
// parte del progreso de la planta en el hero.
const PROGRESS_STAGES = STAGES_ORDER.filter((key) => key !== 'Secado' && key !== 'Curado');

// Campos de fecha que delimitan cada etapa del progreso.
const STAGE_DATE_FIELDS = {
  Germinacion: { start: 'birthDate', end: 'inicioVegetativo' },
  Vegetativo: { start: 'inicioVegetativo', end: 'inicioFloracion' },
  Floracion: { start: 'inicioFloracion', end: 'inicioLavado' },
  'Lavado de Raices': { start: 'inicioLavado', end: 'inicioSecado' },
};

// Precarga acotada: al abrir un día se piden en segundo plano las fotos de los
// días vecinos (±1) y de la misma fecha la semana anterior/siguiente (±7), que
// es a donde saltan las flechas con Shift. El Set evita repetir pedidos y el
// cache HTTP inmutable de Storage evita volver a descargarlas.
const preloadedPhotoUrls = new Set();
const preloadPhoto = (url) => {
  if (!url || preloadedPhotoUrls.has(url)) return;
  preloadedPhotoUrls.add(url);
  const image = new Image();
  image.decoding = 'async';
  image.onerror = () => preloadedPhotoUrls.delete(url);
  image.src = url;
};

const shiftDayKey = (key, delta) => {
  const [day, month, year] = key.split('/').map(Number);
  if (!day || !month || !year) return '';
  return getDayKey(new Date(year, month - 1, day + delta));
};

const DAY_MS = 24 * 60 * 60 * 1000;

// Etiqueta corta para el stepper del hero (la etapa completa no entra en la barra).
const STAGE_SHORT = {
  Germinacion: 'Germinacion',
  Vegetativo: 'Vegetativo',
  Floracion: 'Floracion',
  'Lavado de Raices': 'Lavado',
};

// Variantes claras para texto sobre fondo oscuro. Los colores de `STAGE_PALETTE`
// son saturados y se usan para las barras, pero como tipografía no contrastan.
const STAGE_TEXT_PALETTE = {
  Germinacion: '#ce93d8',
  Vegetativo: '#81c784',
  Floracion: '#ef9a9a',
  'Lavado de Raices': '#4dd0e1',
  Secado: '#ffb74d',
  Curado: '#b0bec5',
};

const stageKeyOf = (plant) => (plant?.etapa === 'Enfrascado' ? 'Curado' : plant?.etapa);

const MeasureTile = ({ label, value, unit, subValue, color }) => (
  <Box
    sx={{
      p: 1.75,
      borderRadius: 2,
      textAlign: 'center',
      border: `1px solid ${alpha(color, 0.24)}`,
      bgcolor: alpha(color, 0.07),
      display: 'flex',
      flexDirection: 'column',
    }}
  >
    <Typography
      variant="caption"
      sx={{ fontWeight: 700, letterSpacing: 0.5, color: 'text.secondary', display: 'block', mb: 0.5 }}
    >
      {label}
    </Typography>
    {/* El cuerpo ocupa el alto restante y centra el valor (o el par
        valor/tachado de pH) sin mover la etiqueta del resto de las cards. */}
    <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', minHeight: 0 }}>
      <Typography variant="h6" sx={{ fontWeight: 800, lineHeight: 1.1, color }}>
        <AnimatedValue value={`${value}${unit}`} align="center" />
      </Typography>
      {subValue != null && (
        <Typography
          variant="caption"
          sx={{ display: 'block', mt: 0.25, color: alpha(color, 0.55), textDecoration: 'line-through' }}
        >
          <AnimatedValue value={`${subValue}${unit}`} align="center" />
        </Typography>
      )}
    </Box>
  </Box>
);

// Mediciones por defecto cuando el día no tiene log cargado. Se mantienen las
// cuatro tarjetas para que el bloque conserve la misma altura entre días.
const EMPTY_MEASUREMENTS = [
  { key: 'ph', label: 'pH', value: '-', unit: '', color: '#4CAF50' },
  { key: 'ec', label: 'EC', value: '-', unit: '', color: '#2196F3' },
  { key: 'ppm', label: 'PPM', value: '-', unit: '', color: '#FF9800' },
  { key: 'temp', label: 'Temp', value: '-', unit: '', color: '#E91E63' },
];

// Chip del horario del log. Siempre visible: '--:--' cuando no hay dato.
const TimeChip = ({ value }) => {
  const theme = useTheme();
  return (
    <Box
      sx={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 0.6,
        px: 1.5,
        py: 0.5,
        mb: 1.5,
        borderRadius: 999,
        bgcolor: alpha(theme.palette.text.primary, 0.08),
      }}
    >
      <AccessTimeIcon sx={{ fontSize: 18, color: theme.palette.primary.light }} />
      <Typography variant="h6" sx={{ fontWeight: 800, color: 'text.primary', lineHeight: 1.1 }}>
        <AnimatedValue value={value} align="center" />
      </Typography>
    </Box>
  );
};

// Barra de progreso de las 4 etapas de cultivo, según la fecha seleccionada.
const formatShortDate = (value) => {
  if (!value) return '';
  const [d, m, y] = String(value).split('/');
  if (!d || !m || !y) return value;
  return `${Number(d)}/${Number(m)}/${String(y).slice(-2)}`;
};

const StageProgress = ({ plant, selectedDay }) => {
  const theme = useTheme();
  const selectedTs = Date.UTC(
    selectedDay.getFullYear(),
    selectedDay.getMonth(),
    selectedDay.getDate(),
    12,
    0,
    0
  );

  return (
    <Box sx={{ mt: 2, display: 'flex', gap: 0.75 }}>
      {PROGRESS_STAGES.map((key) => {
        const { start: startField, end: endField } = STAGE_DATE_FIELDS[key];
        const startStr = plant?.[startField] || null;
        const endStr = plant?.[endField] || null;
        const endTs = parseDateToTimestamp(endStr);

        const progress = getStageProgress(startStr, endStr, selectedDay, new Date(), {
          startOffsetDays: key === 'Secado' ? 1 : 0,
          includeEndDay: key === 'Lavado de Raices',
        });
        const { percentage, started } = progress;
        // En Lavado de Raíces el día de cosecha es el último día de la etapa:
        // la etapa recién se marca completada al día siguiente.
        const completedTs = key === 'Lavado de Raices' && endTs != null
          ? endTs + DAY_MS
          : endTs;
        const completed = started && completedTs != null && completedTs <= selectedTs;
        const active = started && !completed;

        // Etapa terminada: duración total. En curso: días hasta la fecha
        // seleccionada (el ancho de la barra ya muestra el avance relativo).
        // En Floración el texto sigue sumando durante el Lavado de Raíces.
        const duration = started
          ? getStageCounterDays(plant, key, startStr, endStr, selectedDay)
          : null;

        // Etapa futura con fecha conocida: cuenta regresiva hasta su inicio.
        // Se muestra en negativo para diferenciarla de los días transcurridos.
        const startTs = parseDateToTimestamp(startStr);
        const daysUntilStart = !started && startTs != null && startTs > selectedTs
          ? Math.max(1, Math.round((startTs - selectedTs) / DAY_MS))
          : null;

        const color = STAGE_PALETTE[key] || theme.palette.primary.main;
        const textColor = STAGE_TEXT_PALETTE[key] || theme.palette.primary.light;
        // Las etapas futuras con datos se ven, pero deshabilitadas (grises).
        const dateLabel = startStr ? formatShortDate(startStr) : '';
        const durationLabel = started
          ? (duration != null ? `${duration}d` : '')
          : (daysUntilStart != null ? `-${daysUntilStart}d` : '');
        const showWeeks = key === 'Vegetativo' || key === 'Floracion';
        const stageWeeksLabel = started && showWeeks && duration != null
          ? `(S${Math.max(1, Math.floor((duration - 1) / 7) + 1)})`
          : '';
        // En las cuentas regresivas la semana es tiempo restante, no el número
        // de semana de la etapa: se muestra en minúscula y sin depender de la
        // etapa (ej. -42d (6s)).
        const countdownWeeks = !started && daysUntilStart != null
          ? Math.floor(daysUntilStart / 7)
          : 0;
        const weeksLabel = started
          ? stageWeeksLabel
          : (countdownWeeks > 0 ? `(${countdownWeeks}s)` : '');

        return (
          <Box key={key} sx={{ flex: 1, minWidth: 0 }}>
            {/* Fecha de inicio + días transcurridos (o cuenta regresiva si la
                etapa todavía no empezó). */}
            <Box
              sx={{
                display: 'flex',
                alignItems: 'baseline',
                justifyContent: 'space-between',
                gap: 0.5,
                mb: 0.5,
                minHeight: 20,
              }}
            >
              <Typography
                sx={{
                  fontSize: 10.5,
                  fontWeight: 700,
                  letterSpacing: 0.2,
                  lineHeight: 1,
                  color: started ? alpha(textColor, 0.85) : 'text.disabled',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  fontVariantNumeric: 'tabular-nums',
                  transition: 'color 250ms ease',
                }}
              >
                {dateLabel}
              </Typography>
              <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 0.5, flexShrink: 0 }}>
                <Typography
                  sx={{
                    fontSize: 14,
                    fontWeight: 800,
                    lineHeight: 1,
                    color: started ? textColor : 'text.disabled',
                    whiteSpace: 'nowrap',
                    transition: 'color 250ms ease',
                  }}
                >
                  <AnimatedValue value={durationLabel} align="right" />
                </Typography>
                {weeksLabel && (
                  <Typography
                    sx={{
                      fontSize: 9.5,
                      fontWeight: 700,
                      lineHeight: 1,
                      color: started ? alpha(textColor, 0.85) : 'text.disabled',
                      whiteSpace: 'nowrap',
                      transition: 'color 250ms ease',
                    }}
                  >
                    <AnimatedValue value={weeksLabel} align="right" />
                  </Typography>
                )}
              </Box>
            </Box>

            <Box
              role="progressbar"
              aria-label={
                started
                  ? `${STAGE_SHORT[key]} ${Math.round(percentage)}%`
                  : daysUntilStart != null
                    ? `Faltan ${daysUntilStart} días para ${STAGE_SHORT[key]}`
                    : `${STAGE_SHORT[key]} sin iniciar`
              }
              aria-valuenow={Math.round(percentage)}
              aria-valuemin={0}
              aria-valuemax={100}
              sx={{
                height: 6,
                borderRadius: 999,
                overflow: 'hidden',
                bgcolor: started ? alpha(color, 0.18) : alpha(theme.palette.text.primary, 0.1),
                opacity: active ? 1 : completed ? 0.65 : 1,
                boxShadow: active ? `0 0 0 2px ${alpha(color, 0.22)}` : 'none',
                transition: 'background-color 250ms ease, opacity 250ms ease, box-shadow 250ms ease',
              }}
            >
              <Box
                sx={{
                  height: '100%',
                  width: `${percentage}%`,
                  borderRadius: 999,
                  bgcolor: color,
                  transition: 'width 350ms cubic-bezier(0.4, 0, 0.2, 1)',
                }}
              />
            </Box>
            <Typography
              variant="caption"
              sx={{
                display: 'block',
                mt: 0.75,
                fontSize: 10.5,
                fontWeight: active ? 700 : 500,
                lineHeight: 1.1,
                textAlign: 'center',
                color: started ? textColor : 'text.disabled',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
                transition: 'color 250ms ease',
              }}
            >
              {STAGE_SHORT[key]}
            </Typography>
          </Box>
        );
      })}
    </Box>
  );
};

/**
 * Detalle de planta en desktop (≥ md).
 * Dashboard: hero con identidad + etapa, KPIs, columna izquierda con el día
 * seleccionado / fotos / mediciones / evolución y columna derecha con acciones
 * y ficha. Toda la lógica y los handlers viven en `Plant.jsx`.
 */
const PlantDesktop = ({
  plant,
  ambiente,
  foliarLabel = '',
  foliarStatus = 'warning',
  onFoliarClick,
  selectedDay,
  chartHighlightToken = 0,
  selectedKey,
  onDaySelect,
  getDayStageColor,
  dayLogData,
  dayActions,
  isFuture,
  canChangeStage,
  onChangeStage,
  onChangeProfilePhoto,
  onAction,
  onWeight,
  onArchive,
  stageRanges,
  timeline,
  siblingPosition,
  onPreviousPlant,
  onNextPlant,
  onOpenPhoto,
}) => {
  const theme = useTheme();

  // El hero sigue la etapa del día seleccionado (no la etapa actual de la
  // planta), para que el color acompañe al navegar por el historial.
  const stageKey = useMemo(() => {
    const selectedTs = Date.UTC(
      selectedDay.getFullYear(),
      selectedDay.getMonth(),
      selectedDay.getDate(),
      12, 0, 0
    );
    const active = (stageRanges || []).find(
      (range) => selectedTs >= range.start && selectedTs < range.end
    );
    return active?.stage || stageKeyOf(plant) || 'Germinacion';
  }, [stageRanges, selectedDay, plant]);
  const stageColor = STAGE_PALETTE[stageKey] || theme.palette.primary.main;
  const stageTextColor = STAGE_TEXT_PALETTE[stageKey] || theme.palette.primary.light;
  // En secado/curado no se registran fotos: se ocultan las tres tomas del día.
  const isDryingDay = stageKey === 'Secado' || stageKey === 'Curado';
  const profilePhotoDate = getProfilePhotoDate(plant);

  const [actionMenuAnchor, setActionMenuAnchor] = useState(null);

  // Al hacer click en un día del gráfico se selecciona y se lleva la vista a
  // la tarjeta del día, que está arriba del gráfico.
  const dayCardRef = useRef(null);
  const handleChartDaySelect = useCallback((date) => {
    onDaySelect?.(date);
    window.requestAnimationFrame(() => {
      dayCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }, [onDaySelect]);

  const entries = dayLogData?.completeEntries || [];

  const todayKey = getDayKey(new Date());
  const isToday = selectedKey === todayKey;

  // Desplazamiento del día seleccionado respecto de hoy, con signo: -23d son
  // 23 días antes y +5d, 5 días después. Desde una semana se agrega el
  // equivalente en semanas para dar contexto sin perder el número de días.
  const dayOffset = useMemo(() => {
    const today = new Date();
    const todayTs = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
    const selectedTs = Date.UTC(selectedDay.getFullYear(), selectedDay.getMonth(), selectedDay.getDate());
    const days = Math.round((selectedTs - todayTs) / DAY_MS);
    if (!days) return null;

    const weeks = Math.floor(Math.abs(days) / 7);
    return {
      days,
      weeks,
      label: `${days > 0 ? '+' : ''}${days}d${weeks > 0 ? ` (${weeks}s)` : ''}`,
      detail: days < 0
        ? `${Math.abs(days)} ${Math.abs(days) === 1 ? 'día' : 'días'} antes de hoy${weeks > 0 ? ` · ${weeks} ${weeks === 1 ? 'semana' : 'semanas'}` : ''}`
        : `Dentro de ${days} ${days === 1 ? 'día' : 'días'}${weeks > 0 ? ` · ${weeks} ${weeks === 1 ? 'semana' : 'semanas'}` : ''}`,
    };
  }, [selectedDay]);

  // Fotos del día según el set de tomas de la etapa seleccionada: germinación
  // sólo raíces; vegetativo lejano + raíces; floración en adelante las tres.
  // Se conserva el índice original de cada toma para que el visor abra la
  // foto correcta aunque se hayan quitado cards.
  const dayPhotoSlots = useMemo(() => {
    const slots = getDayPhotoSlots(plant.images, selectedKey);
    return getPhotoShotsForStage(stageKey).map((shot) => {
      const index = PHOTO_SHOTS.findIndex((candidate) => candidate.key === shot.key);
      return { index, label: shot.label, photo: slots[index] || null };
    });
  }, [plant.images, selectedKey, stageKey]);

  // Precarga sólo los días que el usuario puede alcanzar con las flechas:
  // ±1 día y ±7 días (Shift). El cache inmutable de Storage evita repetir.
  useEffect(() => {
    const urls = new Set();
    [-7, -1, 1, 7].forEach((offset) => {
      const dateKey = shiftDayKey(selectedKey, offset);
      getDayPhotoSlots(plant.images, dateKey).forEach((photo) => {
        const url = photo?.url || photo?.thumbUrl || photo?.dataUrl;
        if (url) urls.add(url);
      });
    });
    if (urls.size === 0) return undefined;

    const load = () => urls.forEach(preloadPhoto);
    if (typeof window.requestIdleCallback === 'function') {
      const id = window.requestIdleCallback(load, { timeout: 1500 });
      return () => window.cancelIdleCallback?.(id);
    }
    const timer = setTimeout(load, 150);
    return () => clearTimeout(timer);
  }, [plant.images, selectedKey]);

  const hasMeasurements = useMemo(() => {
    if (!plant.birthDate) return false;
    const sources = [
      ...Object.values(plant.logs || {}),
      ...Object.values(plant.irrigations || {}),
    ];
    return sources.some(
      (entry) =>
        entry?.date &&
        (entry.ph !== undefined ||
          entry.ec !== undefined ||
          entry.ppm !== undefined ||
          entry.waterTemp !== undefined)
    );
  }, [plant]);

  // Cosechada y todavía en seguimiento: el botón de acción pasa a ser el
  // pesaje del día (húmedo durante el Secado, seco al terminar) y la fila
  // rápida queda Foto · Pesaje · etapa · Finalizar.
  const harvested = isHarvestedPlant(plant);
  const showHarvestMenu = !plant.isArchived && harvested;
  const harvestWeightAction = getHarvestWeightAction(plant);
  const archiveStageAction = isArchiveStageAction(plant.etapa);

  const actionMenuItems = [
    { key: 'solucion', label: 'Nueva Solución', icon: WaterDropIcon, color: '#00BCD4', onClick: () => onAction('solucion') },
    { key: 'aditivo', label: 'Aditivo foliar', icon: SpaIcon, color: '#7CB342', onClick: () => onAction('aditivo') },
    { key: 'insecticida', label: 'Insecticida', icon: BugReportIcon, color: '#FF5722', onClick: () => onAction('insecticida') },
    { key: 'poda', label: 'Poda', icon: ContentCutIcon, color: '#4CAF50', onClick: () => onAction('poda') },
    { key: 'transplante', label: 'Transplante', icon: SwapHorizIcon, color: '#2196F3', onClick: () => onAction('transplante') },
    { key: 'ambiente', label: 'Cambiar ambiente', icon: MeetingRoomOutlinedIcon, color: '#3f51b5', onClick: () => onAction('ambiente') },
  ];

  return (
    <PageContainer wide>
      {/* ── Identidad + etapa ── */}
      <Paper
        variant="outlined"
        sx={{
          p: 3,
          mb: 3,
          borderRadius: 3,
          bgcolor: alpha(stageColor, 0.04),
          borderColor: alpha(stageColor, 0.28),
          display: 'flex',
          alignItems: 'center',
          gap: 3,
          flexWrap: 'wrap',
          transition: 'background-color 250ms ease, border-color 250ms ease',
        }}
      >
        <Box sx={{ position: 'relative', flexShrink: 0, alignSelf: 'center' }}>
          <Box
            component={plant.profilePhotoUrl ? 'button' : 'div'}
            type={plant.profilePhotoUrl ? 'button' : undefined}
            onClick={plant.profilePhotoUrl
              ? () => onOpenPhoto?.({
                src: plant.profilePhotoUrl,
                title: plant.name,
                subtitle: ['Foto de perfil', profilePhotoDate].filter(Boolean).join(' · '),
                alt: `Foto de ${plant.name}${profilePhotoDate ? ` del ${profilePhotoDate}` : ''}`,
              })
              : undefined}
            aria-label={plant.profilePhotoUrl ? 'Ver foto de perfil a pantalla completa' : undefined}
            sx={{
              width: 112,
              height: 112,
              p: 0,
              position: 'relative',
              font: 'inherit',
              borderRadius: 3,
              overflow: 'hidden',
              bgcolor: alpha(stageColor, 0.14),
              border: '2px solid',
              borderColor: alpha(stageColor, 0.35),
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: stageTextColor,
              cursor: plant.profilePhotoUrl ? 'zoom-in' : 'default',
              transition: 'background-color 250ms ease, border-color 250ms ease, color 250ms ease',
              '&:focus-visible': {
                outline: '2px solid',
                outlineColor: theme.palette.primary.main,
                outlineOffset: 2,
              },
              '&:hover .profile-photo-zoom': {
                opacity: plant.profilePhotoUrl ? 1 : 0,
              },
            }}
          >
            {plant.profilePhotoUrl ? (
              <>
                <Box
                  component="img"
                  src={plant.profilePhotoUrl}
                  alt={plant.name}
                  sx={{ width: '100%', height: '100%', objectFit: 'cover' }}
                />
                <Box
                  aria-hidden
                  className="profile-photo-zoom"
                  sx={{
                    position: 'absolute',
                    inset: 0,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    bgcolor: alpha('#000', 0.35),
                    color: '#fff',
                    opacity: 0,
                    transition: 'opacity 150ms ease',
                  }}
                >
                  <ZoomInIcon />
                </Box>
              </>
            ) : (
              getStageIcon(stageKey, 'large')
            )}
          </Box>
          <Tooltip title="Cambiar foto de perfil">
            <IconButton
              size="small"
              onClick={onChangeProfilePhoto}
              aria-label="Cambiar foto de perfil"
              sx={{
                position: 'absolute',
                right: -6,
                bottom: -6,
                bgcolor: 'background.paper',
                border: '1px solid',
                borderColor: 'divider',
                color: stageTextColor,
                '&:hover': { bgcolor: alpha(stageColor, 0.12) },
              }}
            >
              <PhotoCameraOutlinedIcon sx={{ fontSize: 16 }} />
            </IconButton>
          </Tooltip>
        </Box>

        <Box sx={{ flex: 1, minWidth: 260 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 1, md: 2 }, flexWrap: 'wrap' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap', minWidth: 0, flexShrink: 0 }}>
              <Typography
                variant="h4"
                data-plant-title
                tabIndex={-1}
                sx={{ fontWeight: 800, lineHeight: 1.1, outline: 'none' }}
              >
                {plant.name}
              </Typography>
              {!harvested && (
                <Chip
                  size="small"
                  label={ambiente ? `Ambiente ${ambiente.number}` : 'Sin ambiente'}
                  sx={{
                    height: 24,
                    fontWeight: 700,
                    bgcolor: alpha(theme.palette.primary.main, 0.14),
                    color: theme.palette.primary.light,
                  }}
                />
              )}
              {foliarLabel && (
                <FoliarReminderBanner label={foliarLabel} status={foliarStatus} onClick={onFoliarClick} />
              )}
              {ambiente?.rdwc && (
                <Chip
                  size="small"
                  label="RDWC"
                  sx={{
                    height: 24,
                    fontWeight: 700,
                    bgcolor: alpha(theme.palette.info.main, 0.14),
                    color: theme.palette.info.main,
                  }}
                />
              )}
              {plant.isArchived && (
                <Chip size="small" label="Archivada" variant="outlined" sx={{ height: 24, fontWeight: 700 }} />
              )}
            </Box>

            {harvested && (
              <DryingLifeBar
                plant={plant}
                selectedDay={selectedDay}
                sx={{
                  flex: '1 1 340px',
                  width: 'auto',
                  minWidth: { md: 300 },
                }}
              />
            )}

            {siblingPosition && (
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.25, ml: harvested ? 0 : 'auto', flexShrink: 0 }}>
                <Tooltip title="Planta anterior">
                  <span>
                    <IconButton
                      size="small"
                      aria-label="Planta anterior"
                      disabled={siblingPosition.index === 0}
                      onClick={onPreviousPlant}
                    >
                      <ChevronLeftIcon fontSize="small" />
                    </IconButton>
                  </span>
                </Tooltip>
                <Typography
                  variant="caption"
                  sx={{ fontWeight: 700, color: 'text.secondary', fontVariantNumeric: 'tabular-nums' }}
                >
                  {siblingPosition.index + 1} / {siblingPosition.total}
                </Typography>
                <Tooltip title="Planta siguiente">
                  <span>
                    <IconButton
                      size="small"
                      aria-label="Planta siguiente"
                      disabled={siblingPosition.index === siblingPosition.total - 1}
                      onClick={onNextPlant}
                    >
                      <ChevronRightIcon fontSize="small" />
                    </IconButton>
                  </span>
                </Tooltip>
              </Box>
            )}
          </Box>

          <StageProgress plant={plant} selectedDay={selectedDay} />
        </Box>
      </Paper>

      {/* ── Selector de semana (full width) ── */}
      <Paper
        variant="outlined"
        sx={{
          mb: 3,
          borderRadius: 3,
          overflow: 'hidden',
        }}
      >
        <WeekStrip
          allPlants={[plant]}
          selectedDay={selectedDay}
          onDaySelect={onDaySelect}
          showLabels={false}
          showMonthLabel
          dense
          hideArrows
          followSelectedDay
          getStageColor={getDayStageColor}
        />
      </Paper>

      {/* ── Acciones ── */}
      {!plant.isArchived && (
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { md: 'repeat(2, 1fr)', lg: 'repeat(4, 1fr)' },
            gap: 2,
            mb: 3,
          }}
        >
          <ActionTile
            icon={<PhotoCameraOutlinedIcon />}
            label="Foto"
            sub="Cámara"
            color="#FF9800"
            onClick={() => onAction('foto')}
            disabled={plant.isArchived || isFuture || harvested}
          />
          {showHarvestMenu && harvestWeightAction ? (
            <ActionTile
              icon={<MonitorWeightIcon />}
              label={harvestWeightAction.label}
              sub={harvestWeightAction.sub}
              color={harvestWeightAction.color}
              onClick={() => onWeight(harvestWeightAction.tipo)}
              disabled={harvestWeightAction.disabled}
            />
          ) : (
            <ActionTile
              icon={<FlashOnIcon />}
              label="Acción"
              sub="Solución, poda…"
              color="#00BCD4"
              onClick={(event) => setActionMenuAnchor(event.currentTarget)}
              disabled={plant.isArchived}
            />
          )}
          {!showHarvestMenu && (
            <ActionTile
              icon={<DescriptionOutlinedIcon />}
              label="Log"
              sub="pH, EC y temp."
              color="#7c4dff"
              onClick={() => onAction('log')}
              disabled={plant.isArchived || isFuture}
            />
          )}
          {(!showHarvestMenu || !archiveStageAction) && (
            <ActionTile
              icon={archiveStageAction ? <ArchiveOutlinedIcon /> : <ArrowForwardIcon />}
              label={getStageActionLabel(plant.etapa)}
              sub={archiveStageAction ? 'Cerrar el ciclo' : 'Siguiente etapa'}
              color={archiveStageAction ? theme.palette.error.main : '#43a047'}
              onClick={archiveStageAction ? onArchive : onChangeStage}
              disabled={plant.isArchived || isFuture || (!canChangeStage && !archiveStageAction)}
            />
          )}
          {showHarvestMenu && (
            <ActionTile
              icon={<ArchiveOutlinedIcon />}
              label="Finalizar planta"
              sub="Cerrar el ciclo"
              color={theme.palette.error.main}
              onClick={onArchive}
            />
          )}
        </Box>
      )}

      <Menu
        anchorEl={actionMenuAnchor}
        open={Boolean(actionMenuAnchor)}
        onClose={() => setActionMenuAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
        transformOrigin={{ vertical: 'top', horizontal: 'left' }}
        PaperProps={{ sx: { mt: 1, minWidth: 220, borderRadius: 2 } }}
      >
        {actionMenuItems.map(({ key, label, icon: Icon, color, onClick }) => (
          <MenuItem
            key={key}
            onClick={() => {
              setActionMenuAnchor(null);
              onClick();
            }}
          >
            <ListItemIcon>
              <Icon sx={{ fontSize: 18, color }} />
            </ListItemIcon>
            <ListItemText
              primary={label}
              primaryTypographyProps={{ fontSize: '0.85rem', fontWeight: 600 }}
            />
          </MenuItem>
        ))}
      </Menu>

      {/* ── Día seleccionado + evolución (full width) ── */}
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5, minWidth: 0 }}>
        <Paper
          ref={dayCardRef}
          variant="outlined"
          sx={{ borderRadius: 3, overflow: 'hidden', scrollMarginTop: APPBAR_SPACE }}
        >
          <CardHeader
            caption="DÍA SELECCIONADO"
            title={<AnimatedValue value={isToday ? `Hoy · ${formatDayLabel(selectedKey)}` : formatDayLabel(selectedKey)} />}
            titleSx={{ fontSize: '1.55rem', fontWeight: 800, letterSpacing: -0.3 }}
            titleAccessory={dayOffset ? (
              <Tooltip
                title={`${dayOffset.detail} · ${plant.isArchived ? 'H para volver al día de cosecha' : 'H para volver a hoy'}`}
              >
                <Chip
                  size="small"
                  label={dayOffset.label}
                  aria-label={dayOffset.detail}
                  sx={{
                    height: 26,
                    fontWeight: 800,
                    fontVariantNumeric: 'tabular-nums',
                    bgcolor: alpha(dayOffset.days < 0 ? theme.palette.info.main : theme.palette.warning.main, 0.14),
                    color: dayOffset.days < 0 ? theme.palette.info.light : theme.palette.warning.main,
                    border: `1px solid ${alpha(dayOffset.days < 0 ? theme.palette.info.main : theme.palette.warning.main, 0.32)}`,
                    '& .MuiChip-label': { px: 1.25, fontSize: '0.8rem' },
                  }}
                />
              </Tooltip>
            ) : null}
            action={
                isFuture ? (
                  <Chip
                    size="small"
                    label="Día futuro"
                    sx={{
                      height: 22,
                      fontWeight: 700,
                      bgcolor: alpha(theme.palette.warning.main, 0.14),
                      color: theme.palette.warning.main,
                    }}
                  />
                ) : null
              }
            />

            {/* ── Fotos del día: sólo las tomas de la etapa, centradas y sin
                agrandar las cards (mantienen 1/3 del ancho original). Se
                ocultan durante Secado/Curado. ── */}
            {!isDryingDay && (
              <Box
                sx={{
                  display: 'flex',
                  justifyContent: 'center',
                  gap: 2,
                  px: 2.5,
                  pt: 2.5,
                }}
              >
                {dayPhotoSlots.map(({ index, label, photo }) => {
                  const title = photo?.shotType || label;
                  return (
                    <Box
                      key={index}
                      component={photo ? 'button' : 'div'}
                      type={photo ? 'button' : undefined}
                      onClick={photo
                        ? () => onOpenPhoto?.({ mode: 'day', slotIndex: index })
                        : undefined}
                      aria-label={photo ? `Ver foto ${title} a pantalla completa` : undefined}
                      sx={{
                        position: 'relative',
                        // Mismo ancho que una columna de la grilla de 3 anterior.
                        width: 'calc((100% - 32px) / 3)',
                        flexShrink: 0,
                        aspectRatio: '1 / 1',
                        m: 0,
                        p: 0,
                        font: 'inherit',
                        color: 'inherit',
                        textAlign: 'inherit',
                        borderRadius: 3,
                        overflow: 'hidden',
                        border: '1px solid',
                        borderColor: 'divider',
                        bgcolor: photo ? 'action.hover' : alpha(theme.palette.background.paper, 0.45),
                        cursor: photo ? 'zoom-in' : 'default',
                        '&:hover .photo-zoom': { opacity: photo ? 1 : 0 },
                        '&:focus-visible': {
                          outline: '2px solid',
                          outlineColor: theme.palette.primary.main,
                          outlineOffset: 2,
                        },
                        '&:focus-visible .photo-zoom': { opacity: photo ? 1 : 0 },
                      }}
                    >
                      <CrossfadeImage
                        src={photo ? (photo.url || photo.thumbUrl || photo.dataUrl) : null}
                        thumbSrc={photo?.thumbUrl}
                        alt={title}
                      />
                      <Box
                        sx={{
                          position: 'absolute',
                          inset: 0,
                          display: 'flex',
                          alignItems: 'flex-end',
                          justifyContent: 'center',
                          p: 1.5,
                          pointerEvents: 'none',
                          background: photo
                            ? 'linear-gradient(to top, rgba(0,0,0,0.88) 0%, rgba(0,0,0,0.55) 28%, rgba(0,0,0,0) 62%)'
                            : 'none',
                        }}
                      >
                        <Typography
                          variant="subtitle2"
                          sx={{
                            fontWeight: 700,
                            letterSpacing: 0.3,
                            textAlign: 'center',
                            color: photo ? '#fff' : 'text.disabled',
                            textShadow: photo ? '0 1px 6px rgba(0,0,0,0.85)' : 'none',
                          }}
                        >
                          {title}
                        </Typography>
                      </Box>

                      {photo && (
                        <Box
                          aria-hidden
                          className="photo-zoom"
                          sx={{
                            position: 'absolute',
                            top: 10,
                            right: 10,
                            width: 32,
                            height: 32,
                            borderRadius: '50%',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            bgcolor: alpha('#000', 0.42),
                            backdropFilter: 'blur(6px)',
                            color: '#fff',
                            opacity: 0,
                            pointerEvents: 'none',
                            transition: 'opacity 150ms ease',
                          }}
                        >
                          <ZoomInIcon sx={{ fontSize: 18 }} />
                        </Box>
                      )}
                    </Box>
                  );
                })}
              </Box>
            )}

            {(!isDryingDay || dayActions.length > 0) && (
              <Box sx={{ p: 2.5 }}>
                {!isDryingDay && (
                  <>
                    {/* Mediciones: siempre visibles en cultivo. Sin log cargado
                        se muestran '--:--' y '-' para conservar la altura. */}
                    {entries.length > 0 ? (
                      entries.map((entry, index) => {
                        const phMain = entry.phReg ?? entry.ph ?? null;
                        const phStrikethrough = entry.phReg != null && entry.ph != null ? entry.ph : null;
                        const cards = [
                          { key: 'ph', label: 'pH', value: phMain, subValue: phStrikethrough, color: '#4CAF50', unit: '' },
                          { key: 'ec', label: 'EC', value: entry.ec, color: '#2196F3', unit: ' mS/cm' },
                          { key: 'ppm', label: 'PPM', value: entry.ppm, color: '#FF9800', unit: '' },
                          { key: 'temp', label: 'Temp', value: entry.waterTemp, color: '#E91E63', unit: '°C' },
                        ].filter((card) => card.value !== undefined && card.value !== null);

                        return (
                          <Box key={index} sx={{ mt: index === 0 ? 0 : 2.5 }}>
                            <TimeChip value={entry.time || '--:--'} />
                            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 1 }}>
                              {cards.map((card) => (
                                <MeasureTile
                                  key={card.key}
                                  label={card.label}
                                  value={card.value}
                                  unit={card.unit}
                                  subValue={card.subValue}
                                  color={card.color}
                                />
                              ))}
                            </Box>
                          </Box>
                        );
                      })
                    ) : (
                      <Box>
                        <TimeChip value="--:--" />
                        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 1 }}>
                          {EMPTY_MEASUREMENTS.map((card) => (
                            <MeasureTile key={card.key} {...card} />
                          ))}
                        </Box>
                      </Box>
                    )}
                  </>
                )}

                {dayActions.length > 0 && (
                  <>
                    {!isDryingDay && <Divider sx={{ my: 2.5 }} />}

                    <Typography variant="caption" sx={{ fontWeight: 700, letterSpacing: 1, color: 'text.secondary' }}>
                      ACTIVIDAD DEL DÍA
                    </Typography>
                    <AnimatedSwap value={selectedKey}>
                      <Box sx={{ mt: 1.5 }}>
                        <PlantDayActivityCard activities={dayActions} variant="timeline" />
                      </Box>
                    </AnimatedSwap>
                  </>
                )}
              </Box>
            )}
          </Paper>

          {hasMeasurements && (
            <PlantEvolutionChart
              plant={plant}
              stageRanges={stageRanges}
              timeline={timeline}
              onDaySelect={handleChartDaySelect}
              selectedDay={selectedDay}
              highlightToken={chartHighlightToken}
            />
          )}
      </Box>
    </PageContainer>
  );
};

export default PlantDesktop;
