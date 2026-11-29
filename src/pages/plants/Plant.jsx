import React, { useState, useMemo, useCallback, useEffect, useLayoutEffect, useRef } from "react";
import { useNavigate, useParams, useLocation } from "react-router-dom";
import { motion, useMotionValue, animate } from 'framer-motion';
import Swal from 'sweetalert2';
import { Box, Typography, Chip, alpha, Popover, IconButton, ButtonBase } from "@mui/material";
import { useTheme, lighten } from '@mui/material/styles';
import WaterDropIcon from '@mui/icons-material/WaterDrop';
import BugReportIcon from '@mui/icons-material/BugReport';
import SpaIcon from '@mui/icons-material/Spa';
import ContentCutIcon from '@mui/icons-material/ContentCut';
import SwapHorizIcon from '@mui/icons-material/SwapHoriz';
import ArchiveOutlinedIcon from '@mui/icons-material/ArchiveOutlined';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import PhotoCameraOutlinedIcon from '@mui/icons-material/PhotoCameraOutlined';
import ZoomInIcon from '@mui/icons-material/ZoomIn';
import FlashOnIcon from '@mui/icons-material/FlashOn';
import DescriptionOutlinedIcon from '@mui/icons-material/DescriptionOutlined';
import MonitorWeightIcon from '@mui/icons-material/MonitorWeight';
import MeetingRoomOutlinedIcon from '@mui/icons-material/MeetingRoomOutlined';
import {
  AnimatedGroup,
  AnimatedItem,
  AnimatedSwap,
  PageContainer,
  SectionLabel,
  StatTile,
  ActionTile,
  EmptyState,
  PressableRow,
} from "../../design-system";
import Layout from "../../components/layout/Layout";
import { useIsDesktop } from '../../hooks/useIsDesktop';
import { useTabKeyNavigation } from '../../hooks/useTabKeyNavigation';
import { useCarouselWidth } from '../../hooks/useCarouselWidth';
import { useUserDataSlices } from "../../hooks/useUserDataSlices";
import { updatePlant } from "../../services/plants";
import { getWeekStartKey } from "../../utils";
import { isTypingTarget, isWizardOpen } from '../../utils/keyboard';
import { APPBAR_SPACE } from "../../design-system/layoutTokens";
import { backNavigationState } from "../../navigation/backNavigation";
import { isSafeInternalPath, paths } from "../../navigation/paths";
import { formatDayLabel, getAmbientPlants, getArchivedPlantDay, getDayPhotoSlots, getFoliarAppliedLabel, getFoliarDueForDay, getFoliarReminderLabel, getHarvestWeightAction, getNextStageLastDay, getPlantNumber, getPlantTimeline, getPreviousStageLastDay, getProfilePhotoDate, getStageActionLabel, getStageCounterDays, getStageDayInfo, getStageIcon, getStageProgress, getStageRanges, getStageStartTimestamp, isArchiveStageAction, isFoliarAppliedInWeek, isGrowingPlant, isHarvestedPlant, mapStageDayToPlant, normalizeDate, PHOTO_SHOTS, sortNutrientsByOrder, sortPlantsForPhotoOrder, STAGE_PALETTE } from "../../components/plants/plantsHelpers";
import PlantProfilePhotoDialog from "../../components/plants/PlantProfilePhotoDialog";
import { FoliarReminderBanner, DryingLifeBar } from "../../components/plants/PlantShared";
import PhotoViewerDialog from "../../components/shared/PhotoViewerDialog";
import PlantEvolutionChart from "../../components/plants/PlantEvolutionChart";
import PlantDayActivityCard from "../../components/plants/PlantDayActivityCard";
import PlantDesktop from "../../components/plants/PlantDesktop";
import WeekStrip, { getDayKey } from "../../components/plants/WeekStrip";

// Teclas de "volver": Esc y la tecla de borrar (Backspace en Mac, Delete en
// Windows/Linux; en Mac el teclado la rotula "delete").
const BACK_KEYS = ['Escape', 'Backspace', 'Delete'];

// Texto claro de flora para el header del visor: mismo criterio que el texto
// de etapa sobre fondo oscuro de la barra de vida.
const FLORA_DETAIL_COLOR = lighten(STAGE_PALETTE.Floracion, 0.45);

// Durante el Lavado de Raíces el contador de flora sigue corriendo. Va primero
// en formato "Día 38 (S6)" y pintado con el color de Flora; luego el día de
// Lavado en minúscula ("1d · LAVADO") con el color de la etapa. El nodo
// conserva la "d" minúscula bajo el `text-transform: uppercase` del header.
const buildStageDayDetail = (info) => {
  if (!info) return null;
  if (!info.flowering) return info.detail;
  return (
    <>
      <Box
        component="span"
        sx={{ color: FLORA_DETAIL_COLOR, whiteSpace: 'nowrap' }}
      >
        {`Día ${info.flowering.days} (S${info.flowering.weeks})`}
      </Box>
      <Box
        component="span"
        sx={{ textTransform: 'none', whiteSpace: 'nowrap' }}
      >
        {` · ${info.days}d · LAVADO`}
      </Box>
    </>
  );
};

// Mezcla colores hex y devuelve los componentes RGB. Se usa para que el
// degradado del hero termine en el color efectivo del header del WeekStrip.
const parseHex = (hex) => {
  const clean = hex.replace('#', '');
  if (clean.length === 3) return clean.split('').map((c) => parseInt(c + c, 16));
  return [0, 2, 4].map((i) => parseInt(clean.slice(i, i + 2), 16));
};
const mixRgb = (from, to, opacity) =>
  [0, 1, 2].map((i) => Math.round(from[i] * (1 - opacity) + to[i] * opacity));

// Color efectivo del header de meses del WeekStrip: primary 12% (fondo del
// strip) + primary 14% (fila de meses) sobre el background de la app.
const getWeekStripMonthRgb = (theme) => {
  const base = parseHex(theme.palette.background.default);
  const primary = parseHex(theme.palette.primary.main);
  return mixRgb(mixRgb(base, primary, 0.12), primary, 0.14);
};

const STAGE_SHORT = {
  Germinacion: 'Germ.',
  Vegetativo: 'Veg.',
  Floracion: 'Flora',
  'Lavado de Raices': 'Lavado',
  Secado: 'Secado',
  Curado: 'Curado',
};

// Con 6 etapas (cosechadas/archivadas) el ancho por columna baja a ~50 px:
// abreviaturas más cortas para que no se corte ninguna etiqueta.
const STAGE_SHORT_6 = {
  Germinacion: 'Germ.',
  Vegetativo: 'Veg.',
  Floracion: 'Flora',
  'Lavado de Raices': 'Lav.',
  Secado: 'Seco',
  Curado: 'Cura',
};

const normalizeStageKey = (etapa) => (etapa === 'Enfrascado' ? 'Curado' : etapa);

// Etapa que cae en una fecha concreta (el header y el progreso se tiñen con
// esa etapa, no con la etapa global de la planta). Usa los mismos límites
// efectivos que el resto de la app: el día de cosecha sigue en Lavado.
const getStageKeyForDay = (plant, day) => {
  if (!plant) return null;
  const selectedTs = Date.UTC(day.getFullYear(), day.getMonth(), day.getDate(), 12, 0, 0);
  return getStageDayInfo(plant, selectedTs)?.stage || normalizeStageKey(plant.etapa) || null;
};

/** Progreso de etapas compacto para mobile. */
const MobileStageProgress = ({ stages, currentKey }) => {
  const current = stages.find((s) => s.key === currentKey);
  return (
    <Box>
      {current?.started && (
        <Box sx={{ display: 'flex', alignItems: 'baseline', justifyContent: 'center', gap: 0.75, mb: 1.25, px: 0.5 }}>
          <Typography
            sx={{
              fontSize: 13,
              fontWeight: 700,
              letterSpacing: 0.1,
              lineHeight: 1.2,
              color: alpha(current.color, 0.8),
            }}
          >
            {currentKey}
          </Typography>
          {current.days != null && (
            <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 0.1 }}>
              <Typography
                sx={{
                  fontSize: 22,
                  fontWeight: 800,
                  lineHeight: 1,
                  letterSpacing: -0.4,
                  color: current.color,
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                {current.days}
              </Typography>
              <Typography
                sx={{
                  fontSize: 13,
                  fontWeight: 800,
                  lineHeight: 1,
                  color: current.color,
                }}
              >
                d
              </Typography>
              {current.weeks && (currentKey === 'Vegetativo' || currentKey === 'Floracion') && (
                <Typography
                  sx={{
                    fontSize: 11.5,
                    fontWeight: 700,
                    lineHeight: 1,
                    ml: 0.5,
                    color: alpha(current.color, 0.9),
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  {`(S${current.weeks})`}
                </Typography>
              )}
            </Box>
          )}
        </Box>
      )}

      <Box sx={{ display: 'grid', gridTemplateColumns: `repeat(${stages.length}, minmax(0, 1fr))`, gap: 0.75 }}>
        {stages.map((stage) => {
          const active = stage.started;
          const isCurrent = stage.key === currentKey;
          const percentage = Math.round(stage.progress || 0);
          return (
            <Box key={stage.key} sx={{ minWidth: 0 }}>
              <Box
                role="progressbar"
                aria-label={`${STAGE_SHORT_6[stage.key] || STAGE_SHORT[stage.key] || stage.key} ${percentage}%`}
                aria-valuenow={percentage}
                aria-valuemin={0}
                aria-valuemax={100}
                sx={{
                  height: isCurrent ? 7 : 5,
                  borderRadius: 999,
                  bgcolor: alpha(stage.color, active ? 0.2 : 0.16),
                  boxShadow: isCurrent ? `0 0 0 2px ${alpha(stage.color, 0.28)}` : 'none',
                  overflow: 'hidden',
                  transition: 'height 150ms ease, background-color 250ms ease',
                }}
              >
                <Box
                  sx={{
                    height: '100%',
                    width: `${stage.progress || 0}%`,
                    borderRadius: 999,
                    bgcolor: stage.color,
                    transition: 'width 350ms cubic-bezier(0.4, 0, 0.2, 1)',
                  }}
                />
              </Box>
              <Typography
                sx={{
                  mt: 0.6,
                  fontSize: 11,
                  fontWeight: isCurrent ? 800 : 600,
                  textAlign: 'center',
                  color: active ? stage.color : 'text.disabled',
                  lineHeight: 1.15,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {stages.length > 4
                  ? (STAGE_SHORT_6[stage.key] || stage.key)
                  : (STAGE_SHORT[stage.key] || stage.key)}
              </Typography>
              <Typography
                sx={{
                  fontSize: 11,
                  fontWeight: 600,
                  textAlign: 'center',
                  color: 'text.disabled',
                  lineHeight: 1.2,
                  mt: 0.1,
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                {active ? `${stage.days}d` : '—'}
              </Typography>
            </Box>
          );
        })}
      </Box>
    </Box>
  );
};

/** Identidad de la planta en mobile: foto de fondo, datos abajo y acceso a cambiarla. */
const MobilePlantHero = ({ plant, ambiente, foliarLabel = '', foliarStatus = 'warning', onFoliarClick, stageKey, stageColor, stageAction, onChangeProfilePhoto, onOpenPhoto }) => {
  const theme = useTheme();
  const photo = plant.profilePhotoUrl || plant.profilePhotoThumbUrl;
  const profilePhotoDate = getProfilePhotoDate(plant);
  const meta = [
    plant.genetic,
    plant.quantity ? `×${plant.quantity}` : null,
  ].filter(Boolean);
  const isRdwc = !!ambiente?.rdwc;
  // Mismo color efectivo que el header de meses del WeekStrip (primary 12% +
  // primary 14% sobre el background de la app), pero opaco para el degradado.
  const [wr, wg, wb] = getWeekStripMonthRgb(theme);
  const heroGradient = `linear-gradient(180deg, rgba(${wr}, ${wg}, ${wb}, 0) 0%, rgba(${wr}, ${wg}, ${wb}, 0) 45%, rgba(${wr}, ${wg}, ${wb}, 0.35) 65%, rgba(${wr}, ${wg}, ${wb}, 0.9) 82%, rgb(${wr}, ${wg}, ${wb}) 100%)`;
  const flatChipSx = {
    height: 26,
    fontSize: 11,
    fontWeight: 700,
    bgcolor: theme.palette.primary.dark,
    color: theme.palette.primary.contrastText,
  };

  return (
    <Box
      sx={{
        position: 'relative',
        width: '100%',
        height: 'clamp(210px, 30vh, 330px)',
        overflow: 'hidden',
        isolation: 'isolate',
        bgcolor: alpha(stageColor, 0.14),
        color: '#fff',
      }}
    >
      {photo ? (
        <Box
          aria-hidden
          sx={{
            position: 'absolute',
            inset: 0,
            zIndex: 0,
            backgroundImage: `${heroGradient}, url("${photo}")`,
            backgroundSize: 'cover',
            backgroundPosition: 'center',
            backgroundRepeat: 'no-repeat',
          }}
        />
      ) : (
        <Box
          aria-hidden
          sx={{
            position: 'absolute',
            inset: 0,
            zIndex: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            backgroundImage: `${heroGradient}, radial-gradient(circle at 50% 38%, ${alpha(stageColor, 0.55)} 0%, ${alpha(stageColor, 0.16)} 55%, transparent 82%)`,
            backgroundSize: 'cover',
            color: stageColor,
            '& .MuiSvgIcon-root': { fontSize: 96 },
          }}
        >
          {getStageIcon(stageKey, 'large')}
        </Box>
      )}

      {photo && (
        <Box
          component="button"
          type="button"
          onClick={() => onOpenPhoto?.({
            src: plant.profilePhotoUrl || plant.profilePhotoThumbUrl,
            title: plant.name,
            subtitle: ['Foto de perfil', profilePhotoDate].filter(Boolean).join(' · '),
            alt: `Foto de ${plant.name}${profilePhotoDate ? ` del ${profilePhotoDate}` : ''}`,
          })}
          aria-label="Ver foto de la planta a pantalla completa"
          sx={{
            position: 'absolute',
            inset: 0,
            zIndex: 1,
            m: 0,
            p: 0,
            border: 0,
            bgcolor: 'transparent',
            cursor: 'zoom-in',
            '&:focus-visible': {
              outline: '2px solid #fff',
              outlineOffset: -4,
            },
          }}
        />
      )}

      {photo && (
        <Box
          aria-hidden
          sx={{
            position: 'absolute',
            top: 12,
            left: 12,
            zIndex: 3,
            width: 32,
            height: 32,
            borderRadius: '50%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            bgcolor: alpha('#000', 0.35),
            backdropFilter: 'blur(6px)',
            color: '#fff',
            pointerEvents: 'none',
          }}
        >
          <ZoomInIcon sx={{ fontSize: 18 }} />
        </Box>
      )}

      <IconButton
        onClick={onChangeProfilePhoto}
        aria-label="Cambiar foto de la planta"
        sx={{
          position: 'absolute',
          top: 12,
          right: 12,
          zIndex: 3,
          width: 44,
          height: 44,
          color: '#fff',
          bgcolor: alpha('#000', 0.35),
          backdropFilter: 'blur(6px)',
          '&:hover': { bgcolor: alpha('#000', 0.5) },
        }}
      >
        <PhotoCameraOutlinedIcon fontSize="small" />
      </IconButton>

      <Box sx={{ position: 'absolute', left: 0, right: 0, bottom: 0, zIndex: 2, p: 2, pt: 6, pointerEvents: 'none' }}>
        <Box sx={{ display: 'flex', alignItems: 'flex-end', gap: 1.5 }}>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography
              component="h1"
              sx={{
                fontSize: '1.2rem',
                fontWeight: 800,
                lineHeight: 1.15,
                letterSpacing: -0.3,
                color: '#fff',
                textShadow: '0 1px 8px rgba(0,0,0,0.55)',
                display: '-webkit-box',
                WebkitLineClamp: 2,
                WebkitBoxOrient: 'vertical',
                overflow: 'hidden',
              }}
            >
              {plant.name}
            </Typography>

            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, mt: 0.75, flexWrap: 'wrap' }}>
              <Chip
                size="small"
                label={ambiente ? `Ambiente ${ambiente.number}` : 'Sin ambiente'}
                sx={flatChipSx}
              />
              {plant.potVolume ? (
                <Chip size="small" label={`${plant.potVolume} L`} sx={flatChipSx} />
              ) : null}
              {isRdwc && (
                <Chip
                  size="small"
                  label="RDWC"
                  sx={{
                    height: 26,
                    fontSize: 11,
                    fontWeight: 700,
                    bgcolor: alpha(theme.palette.info.main, 0.14),
                    color: 'info.main',
                  }}
                />
              )}
              {plant.isArchived && (
                <Chip
                  size="small"
                  label="Archivada"
                  variant="outlined"
                  sx={{ height: 26, fontSize: 11, fontWeight: 700 }}
                />
              )}
            </Box>

            {foliarLabel && (
              <FoliarReminderBanner
                compact
                label={foliarLabel}
                status={foliarStatus}
                onClick={onFoliarClick}
                sx={{
                  mt: 1,
                  bgcolor: alpha('#000', 0.52),
                  backdropFilter: 'blur(8px)',
                }}
              />
            )}
          </Box>

          {stageAction && (
            <ButtonBase
              data-no-plant-swipe
              onClick={stageAction.onClick}
              disabled={stageAction.disabled}
              aria-label={`${stageAction.label} (siguiente etapa)`}
              sx={{
                pointerEvents: 'auto',
                flexShrink: 0,
                display: { xs: 'inline-flex', sm: 'none' },
                alignItems: 'center',
                gap: 0.75,
                height: 44,
                pl: 1,
                pr: 1.5,
                borderRadius: 999,
                color: '#fff',
                bgcolor: alpha(stageAction.color, 0.94),
                border: '1px solid',
                borderColor: alpha('#fff', 0.3),
                boxShadow: '0 4px 14px rgba(0,0,0,0.32)',
                opacity: stageAction.disabled ? 0.45 : 1,
                transition: 'filter 120ms ease, transform 120ms ease',
                '&:active': stageAction.disabled ? undefined : { transform: 'scale(0.97)' },
                '@media (hover: hover)': {
                  '&:hover': stageAction.disabled ? undefined : { filter: 'brightness(0.94)' },
                },
                '&.Mui-focusVisible': { outline: '2px solid #fff', outlineOffset: 2 },
              }}
            >
              <ArrowForwardIcon sx={{ fontSize: 18 }} />
              <Typography
                sx={{
                  fontSize: 12.5,
                  fontWeight: 800,
                  lineHeight: 1.15,
                  whiteSpace: 'nowrap',
                  color: '#fff',
                  textShadow: '0 1px 2px rgba(0,0,0,0.25)',
                }}
              >
                {stageAction.label}
              </Typography>
            </ButtonBase>
          )}
        </Box>

        {meta.length > 0 && (
          <Typography
            variant="caption"
            sx={{
              display: 'block',
              mt: 0.75,
              fontSize: 11.5,
              lineHeight: 1.3,
              color: 'rgba(255,255,255,0.78)',
            }}
            noWrap
          >
            {meta.join(' · ')}
          </Typography>
        )}
      </Box>
    </Box>
  );
};
// Datos derivados del día seleccionado para una planta. Los comparten la vista
// desktop de la ruta y cada panel del carrusel mobile.
const usePlantDayData = (plant, selectedDay) => {
  const selectedKey = getDayKey(selectedDay);

  const isFuture = useMemo(() => {
    const today = new Date(); today.setHours(23, 59, 59, 999);
    return selectedDay > today;
  }, [selectedDay]);

  const stageTimeline = useMemo(() => {
    if (!plant) return [];
    const stages = [
      { key: 'Germinacion', startField: 'birthDate', endField: 'inicioVegetativo', color: '#8e24aa' },
      { key: 'Vegetativo', startField: 'inicioVegetativo', endField: 'inicioFloracion', color: '#43a047' },
      { key: 'Floracion', startField: 'inicioFloracion', endField: 'inicioLavado', color: '#e53935' },
      { key: 'Lavado de Raices', startField: 'inicioLavado', endField: 'inicioSecado', color: '#00acc1' },
      { key: 'Secado', startField: 'inicioSecado', endField: 'inicioCurado', color: '#fb8c00' },
      { key: 'Curado', startField: 'inicioCurado', endField: null, color: '#546e7a' },
    ];
    const selectedTs = Date.UTC(
      selectedDay.getFullYear(),
      selectedDay.getMonth(),
      selectedDay.getDate(),
      12,
      0,
      0
    );

    return stages.map((s) => {
      const startDateStr = s.key === 'Curado'
        ? (plant.inicioCurado || plant.inicioEnfrascado)
        : plant[s.startField];
      const endDateStr = s.endField ? plant[s.endField] : null;
      const startTs = getStageStartTimestamp(plant, s.key);

      if (startTs == null || startTs > selectedTs) {
        return { key: s.key, days: null, weeks: null, progress: 0, color: s.color, started: false };
      }

      const days = getStageCounterDays(plant, s.key, startDateStr, endDateStr, selectedDay);
      const weeks = Math.max(1, Math.floor(((days || 0) - 1) / 7) + 1);
      const progress = getStageProgress(startDateStr, endDateStr, selectedDay, new Date(), {
        startOffsetDays: s.key === 'Secado' ? 1 : 0,
        includeEndDay: s.key === 'Lavado de Raices',
      });
      return { key: s.key, days, weeks, progress: progress.percentage, color: s.color, started: true };
    });
  }, [plant, selectedDay]);

  const getDayStageColor = useCallback((date) => {
    if (!plant) return null;
    const selectedTs = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate(), 12, 0, 0);
    return getStageDayInfo(plant, selectedTs)?.color || null;
  }, [plant]);

  const dayLogData = useMemo(() => {
    if (!plant?.logs) return { completeEntries: [] };
    const completeEntries = [];
    Object.values(plant.logs).forEach((entry) => {
      if (normalizeDate(entry.date) !== selectedKey) return;
      if (entry.ph !== undefined && entry.ec !== undefined && entry.ppm !== undefined) {
        completeEntries.push(entry);
      }
    });
    return { completeEntries };
  }, [plant, selectedKey]);

  const timeline = useMemo(() => getPlantTimeline(plant), [plant]);
  const stageRanges = useMemo(() => getStageRanges(plant), [plant]);

  const dayActions = useMemo(() => {
    // Las fotos y los pesajes no se muestran en la actividad del día: las
    // fotos tienen su propia fila y el peso se ve en la barra de secado.
    return timeline.filter((e) => (
      e.date === selectedKey
      && e.type !== 'log'
      && e.type !== 'image'
      && e.type !== 'weighIn'
    ));
  }, [timeline, selectedKey]);

  return { selectedKey, isFuture, stageTimeline, getDayStageColor, dayLogData, timeline, stageRanges, dayActions };
};

const MobilePlantPanel = ({
  plant,
  ambiente,
  foliarLabel = '',
  foliarStatus = 'warning',
  onFoliarClick,
  selectedDay,
  chartHighlightToken = 0,
  onDaySelect,
  onGoToToday,
  onChangeProfilePhoto,
  onOpenActionMenu,
  onOpenPhoto,
  compact = false,
}) => {
  const theme = useTheme();
  const navigate = useNavigate();
  const {
    selectedKey,
    isFuture,
    stageTimeline,
    getDayStageColor,
    dayLogData,
    timeline,
    stageRanges,
    dayActions,
  } = usePlantDayData(plant, selectedDay);

  // La etapa del día seleccionado manda en el color/icono del header y en el
  // progreso; no siempre coincide con la etapa actual de la planta.
  const selectedStageKey = getStageKeyForDay(plant, selectedDay) || normalizeStageKey(plant.etapa);
  const selectedStage = stageTimeline.find((s) => s.key === selectedStageKey);
  const selectedStageColor = selectedStage?.color || theme.palette.primary.main;
  const isDryingStage = selectedStageKey === 'Secado' || selectedStageKey === 'Curado';
  const showHarvestMenu = isHarvestedPlant(plant) && !plant.isArchived;
  const harvestWeightAction = getHarvestWeightAction(plant);
  const visibleStages = showHarvestMenu || plant.isArchived
    ? stageTimeline
    : stageTimeline.filter((s) =>
        ['Germinacion', 'Vegetativo', 'Floracion', 'Lavado de Raices'].includes(s.key)
      );

  const [monthR, monthG, monthB] = getWeekStripMonthRgb(theme);
  const monthRowColor = `rgb(${monthR}, ${monthG}, ${monthB})`;

  const weekStripNode = (
    <Box
      data-no-plant-swipe
      sx={{ bgcolor: alpha(theme.palette.primary.main, 0.12), overflow: 'hidden', mt: '-1px' }}
    >
      {/* Tapa la unión con el hero y hace que el degradado siga en la fila de
          meses sin una línea visible. */}
      <Box sx={{ height: 3, bgcolor: monthRowColor }} />
      <WeekStrip
        allPlants={[plant]}
        selectedDay={selectedDay}
        onDaySelect={onDaySelect}
        showLabels={false}
        showMonthLabel
        followSelectedDay
        onGoToToday={onGoToToday}
        getStageColor={getDayStageColor}
      />
    </Box>
  );

  const archiveAction = isArchiveStageAction(plant.etapa);
  const photoAction = {
    label: 'Foto',
    sub: 'Cámara',
    icon: PhotoCameraOutlinedIcon,
    color: '#FF9800',
    onClick: () => navigate(paths.plantPhoto(plant.id)),
    // La foto documenta el cultivo: no aplica a futuro ni durante el secado.
    disabled: isFuture || isHarvestedPlant(plant),
  };
  const logAction = {
    label: 'Log',
    sub: 'pH, EC y temp.',
    icon: DescriptionOutlinedIcon,
    color: '#7c4dff',
    onClick: () => navigate(paths.plantLog(plant.id)),
    disabled: isFuture,
  };
  const actionMenuAction = {
    label: 'Acción',
    sub: 'Solución, poda…',
    icon: FlashOnIcon,
    color: '#00BCD4',
    onClick: onOpenActionMenu,
  };
  // Después de cosechar, el botón de acción es directamente el pesaje: peso
  // húmedo diario durante el Secado y peso seco final al pasar a Curado.
  const weightAction = harvestWeightAction && {
    label: harvestWeightAction.label,
    sub: harvestWeightAction.sub,
    icon: MonitorWeightIcon,
    color: harvestWeightAction.color,
    onClick: () => navigate(paths.plantWeight(plant.id, harvestWeightAction.tipo)),
    disabled: harvestWeightAction.disabled,
  };
  const stageAction = {
    label: getStageActionLabel(plant.etapa),
    sub: archiveAction ? 'Cerrar el ciclo' : 'Siguiente etapa',
    icon: archiveAction ? ArchiveOutlinedIcon : ArrowForwardIcon,
    color: archiveAction ? '#c62828' : '#43a047',
    onClick: () => navigate(archiveAction ? paths.plantArchive(plant.id) : paths.plantStage(plant.id)),
    // Cambiar de etapa tampoco se registra a futuro: la etapa se inicia cuando pasa.
    disabled: isFuture,
  };
  const finalizeAction = {
    label: 'Finalizar planta',
    sub: 'Cerrar el ciclo',
    icon: ArchiveOutlinedIcon,
    color: '#c62828',
    onClick: () => navigate(paths.plantArchive(plant.id)),
  };

  // En phone los cuatro tiles no entran con subtítulos legibles: la etapa
  // siguiente va al hero (a la derecha del nombre) y la fila queda con
  // Foto → Log → Acción (o Foto → Pesaje → Finalizar después de cosechar).
  // Desde sm hay ancho suficiente y la etapa vuelve a la fila en su orden
  // original.
  const stageActionAvailable = !plant.isArchived && !archiveAction;
  const quickActions = showHarvestMenu
    ? [photoAction, weightAction, finalizeAction]
    : [photoAction, logAction, actionMenuAction];
  const gridActions = stageActionAvailable
    ? (showHarvestMenu
      ? [photoAction, weightAction, stageAction, finalizeAction]
      : [...quickActions, stageAction]
    )
    : quickActions;

  const todayKey = getDayKey(new Date());
  const formattedDay = formatDayLabel(selectedKey);
  const dayLabel = selectedKey === todayKey ? `Hoy · ${formattedDay}` : formattedDay;
  const hasChartData = Object.keys(plant.logs || {}).length > 0;

  // Al tocar un día en el gráfico se selecciona y se lleva la vista al bloque
  // del día (el gráfico está al final del panel y, sin scroll, el cambio
  // quedaría fuera de pantalla).
  const dayContentRef = useRef(null);
  const handleChartDaySelect = useCallback((date) => {
    onDaySelect?.(date);
    window.requestAnimationFrame(() => {
      dayContentRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }, [onDaySelect]);

  return (
    <>
      <MobilePlantHero
        plant={plant}
        ambiente={ambiente}
        foliarLabel={foliarLabel}
        foliarStatus={foliarStatus}
        onFoliarClick={onFoliarClick}
        stageKey={selectedStageKey}
        stageColor={selectedStageColor}
        stageAction={stageActionAvailable ? stageAction : null}
        onChangeProfilePhoto={onChangeProfilePhoto}
        onOpenPhoto={onOpenPhoto}
      />

      {weekStripNode}

      <PageContainer
        sx={{
          pt: 2,
          display: 'flex',
          flexDirection: 'column',
          gap: 2.5,
        }}
      >
        {isHarvestedPlant(plant) && (
          <DryingLifeBar plant={plant} selectedDay={selectedDay} compact />
        )}

        <MobileStageProgress stages={visibleStages} currentKey={selectedStageKey} />

        {!plant.isArchived && (
          <Box>
            <AnimatedGroup
              sx={{
                display: 'grid',
                gridTemplateColumns: {
                  xs: 'repeat(3, minmax(0, 1fr))',
                  sm: `repeat(${gridActions.length}, minmax(0, 1fr))`,
                },
                gap: 1.25,
              }}
            >
              {gridActions.map((action) => (
                <AnimatedItem
                  key={action.label}
                  sx={action === stageAction ? { display: { xs: 'none', sm: 'block' } } : undefined}
                >
                  <ActionTile
                    icon={<action.icon />}
                    label={action.label}
                    sub={action.sub}
                    color={action.color}
                    onClick={action.onClick}
                    disabled={action.disabled}
                  />
                </AnimatedItem>
              ))}
            </AnimatedGroup>
          </Box>
        )}

        {/* DÍA / MEDICIÓN */}
        {isDryingStage ? (
          <Box ref={dayContentRef} sx={{ scrollMarginTop: APPBAR_SPACE, px: 0.5 }}>
            <Typography variant="body2" sx={{ fontWeight: 700 }}>{dayLabel}</Typography>
          </Box>
        ) : (
          <Box ref={dayContentRef} sx={{ scrollMarginTop: APPBAR_SPACE }}>
            {dayLogData.completeEntries.length === 0 ? (
              <EmptyState
                compact
                accent="success"
                icon={<DescriptionOutlinedIcon />}
                title={isFuture ? 'Fecha futura' : 'Sin mediciones'}
                description={
                  isFuture
                    ? 'Todavía no hay datos para este día.'
                    : 'Registrá pH, EC y temperatura para seguir la evolución.'
                }
              />
            ) : (
              dayLogData.completeEntries.map((entry, ei) => {
                const phReg = entry.phReg;
                const phMain = phReg ?? entry.ph ?? null;
                const phStrikethrough = phReg && entry.ph ? entry.ph : null;
                const cards = [
                  { type: 'ph', label: 'pH', value: phMain, subValue: phStrikethrough, color: '#4CAF50', unit: '' },
                  { type: 'ec', label: 'EC', value: entry.ec, color: '#2196F3', unit: ' mS/cm' },
                  { type: 'ppm', label: 'PPM', value: entry.ppm, color: '#FF9800', unit: '' },
                  { type: 'temp', label: 'Temp', value: entry.waterTemp, color: '#E91E63', unit: '°C' },
                ].filter((c) => c.value !== undefined && c.value !== null);

                return (
                  <AnimatedSwap key={ei} value={selectedKey}>
                    <Box sx={{ mb: 1.5 }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, mb: 1, px: 0.5 }}>
                        <Typography variant="body2" sx={{ fontWeight: 700 }}>
                          {dayLabel}
                        </Typography>
                        <Chip
                          size="small"
                          label={entry.time || '--:--'}
                          sx={{
                            height: 24,
                            fontSize: 11,
                            fontWeight: 700,
                            bgcolor: alpha('#4CAF50', 0.12),
                            color: '#81c784',
                          }}
                        />
                      </Box>
                      <AnimatedGroup sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 1 }}>
                        {cards.map((c) => (
                          <AnimatedItem key={c.type}>
                            <StatTile
                              center
                              label={c.label}
                              value={`${c.value}${c.unit}`}
                              sub={c.subValue != null ? `antes ${c.subValue}${c.unit}` : undefined}
                              color={c.color}
                              sx={{ minHeight: 84 }}
                            />
                          </AnimatedItem>
                        ))}
                      </AnimatedGroup>
                    </Box>
                  </AnimatedSwap>
                );
              })
            )}
          </Box>
        )}

        {dayActions.length > 0 && (
          <Box>
            <SectionLabel>Actividad del día</SectionLabel>
            <AnimatedSwap value={selectedKey}>
              <PlantDayActivityCard activities={dayActions} variant="timeline" />
            </AnimatedSwap>
          </Box>
        )}

        {hasChartData && (
          <Box data-no-plant-swipe>
            <AnimatedItem>
              {compact ? (
                // Los paneles vecinos del carrusel no montan ApexCharts: se
                // reemplaza por un placeholder de la misma altura para no
                // cambiar el layout al hacer swipe.
                <Box sx={{ height: 250 }} />
              ) : (
                <PlantEvolutionChart
                  plant={plant}
                  stageRanges={stageRanges}
                  timeline={timeline}
                  onDaySelect={handleChartDaySelect}
                  selectedDay={selectedDay}
                  highlightToken={chartHighlightToken}
                />
              )}
            </AnimatedItem>
          </Box>
        )}
      </PageContainer>
    </>
  );
};

const Plant = () => {
  const userData = useUserDataSlices('plants');
  const { plantId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const isDesktop = useIsDesktop();

  const plant = useMemo(() => {
    const id = plantId;
    if (!id || !userData?.plants) return null;
    if (userData.plants.active && userData.plants.active[id]) {
      return { ...userData.plants.active[id], id, isArchived: false };
    }
    if (userData.plants.history && userData.plants.history[id]) {
      return { ...userData.plants.history[id], id, isArchived: true };
    }
    for (const key in userData.plants) {
      if (key !== 'active' && typeof userData.plants[key] === 'object') {
        for (const plantId in userData.plants[key]) {
          if (plantId === id) {
            return { ...userData.plants[key][plantId], id, isArchived: true };
          }
        }
      }
    }
    return null;
  }, [plantId, userData?.plants]);

  const activePlants = useMemo(
    () => (userData?.plants?.active
      ? Object.entries(userData.plants.active).map(([id, p]) => ({ id, ...p }))
      : []),
    [userData?.plants?.active]
  );

  // Recordatorio de foliares: biblioteca + plan semanal. El estado se resuelve
  // después de conocer el día seleccionado.
  const foliarNutrients = useMemo(() => {
    const fertilizantes = userData?.plants?.aditives?.fertilizantes;
    if (!fertilizantes) return [];
    return sortNutrientsByOrder(
      Object.entries(fertilizantes)
        .map(([id, nutrient]) => ({ id, ...nutrient }))
        .filter((nutrient) => !!nutrient.foliar)
    );
  }, [userData]);

  // Plantas alcanzables con swipe: mismo ambiente, en cultivo y en el mismo
  // orden en que aparecen en el jardín. Las cosechadas y archivadas no entran.
  const siblingPlants = useMemo(
    () => (plant && !plant.isArchived
      ? getAmbientPlants(activePlants, plant.id, { excludeHarvested: true })
      : []),
    [activePlants, plant]
  );

  const siblingPosition = useMemo(() => {
    const index = siblingPlants.findIndex((p) => p.id === plant?.id);
    return index >= 0 && siblingPlants.length > 1
      ? { index, total: siblingPlants.length }
      : null;
  }, [plant?.id, siblingPlants]);

  // Ambiente vecino para el modo comparación: el +1 si existe y, si no, el -1.
  // La planta de la derecha es la número 1 de ese ambiente; si hoy no está, se
  // usa la primera en cultivo por orden natural. Es una foto de referencia, no
  // la planta que se está editando: por eso no entra en la navegación normal.
  const compareTarget = useMemo(() => {
    if (!plant?.ambienteId) return null;
    const ambientes = userData?.plants?.ambientes || {};
    const currentNumber = Number(ambientes[plant.ambienteId]?.number);
    if (!Number.isFinite(currentNumber)) return null;

    const ambienteList = Object.entries(ambientes)
      .map(([id, ambiente]) => ({ id, ...ambiente }))
      .filter((ambiente) => Number.isFinite(Number(ambiente.number)));
    const targetAmbiente = ambienteList.find(
      (ambiente) => Number(ambiente.number) === currentNumber + 1
    ) || ambienteList.find(
      (ambiente) => Number(ambiente.number) === currentNumber - 1
    );
    if (!targetAmbiente) return null;

    const candidates = sortPlantsForPhotoOrder(
      activePlants.filter((candidate) => (
        candidate.ambienteId === targetAmbiente.id && isGrowingPlant(candidate)
      ))
    );
    if (candidates.length === 0) return null;

    const targetPlant = candidates.find(
      (candidate) => getPlantNumber(candidate) === 1
    ) || candidates[0];

    return { plant: targetPlant, ambiente: targetAmbiente };
  }, [plant?.ambienteId, userData?.plants?.ambientes, activePlants]);

  const [selectedDay, setSelectedDay] = useState(new Date());

  // Estado del recordatorio para el día seleccionado: sin chip si esa semana
  // no tiene dosis, warning si falta aplicarlo y check si ya se aplicó.
  const foliarStateById = useMemo(() => {
    const states = {};
    const plan = userData?.plants?.plan;
    activePlants.forEach((target) => {
      const { weekInfo, due } = getFoliarDueForDay(target, foliarNutrients, plan, selectedDay);
      if (due.length === 0) return;
      const pending = due.filter((nutrient) => !isFoliarAppliedInWeek(target, nutrient.id, weekInfo));
      if (pending.length === 0) {
        states[target.id] = { status: 'done', label: getFoliarAppliedLabel(due), due };
      } else {
        states[target.id] = { status: 'warning', label: getFoliarReminderLabel(pending), due: pending };
      }
    });
    return states;
  }, [activePlants, foliarNutrients, userData, selectedDay]);

  // Cambia sólo con la navegación por teclado: el gráfico lo usa para resaltar
  // el día seleccionado durante unos segundos.
  const [chartHighlightToken, setChartHighlightToken] = useState(0);
  // Las plantas archivadas se abren en su día de cosecha (último día de Lavado
  // de Raices), no en hoy: es el último día con estado real del ciclo.
  const archivedDayPlantRef = useRef(null);
  useLayoutEffect(() => {
    if (!plant?.id) return;
    if (!plant.isArchived) {
      archivedDayPlantRef.current = null;
      return;
    }
    if (archivedDayPlantRef.current === plant.id) return;
    archivedDayPlantRef.current = plant.id;
    const archivedDay = getArchivedPlantDay(plant);
    if (archivedDay) setSelectedDay(archivedDay);
  }, [plant]);

  const [showProfilePhotoSelector, setShowProfilePhotoSelector] = useState(false);
  const [actionAnchorEl, setActionAnchorEl] = useState(null);
  const [viewerPhoto, setViewerPhoto] = useState(null);
  const [compareOpen, setCompareOpen] = useState(false);

  // Cerrar el visor también apaga la comparación: al volver a abrirlo arranca
  // siempre en el modo simple.
  const closePhotoViewer = useCallback(() => {
    setViewerPhoto(null);
    setCompareOpen(false);
  }, []);

  const { containerRef, width: panelW, widthRef: panelWRef } = useCarouselWidth();
  const panX = useMotionValue(-panelW);
  // Saltar al centro después del commit de la planta nueva, antes del paint.
  useLayoutEffect(() => { panX.jump(-panelW); }, [panelW, panX, plant?.id]);

  const currentIndex = siblingPosition?.index ?? -1;
  const prevPlant = currentIndex > 0 ? siblingPlants[currentIndex - 1] : null;
  const nextPlant = currentIndex >= 0 && currentIndex < siblingPlants.length - 1
    ? siblingPlants[currentIndex + 1]
    : null;
  const hasPrev = Boolean(prevPlant);
  const hasNext = Boolean(nextPlant);

  const touchStartX = useRef(0);
  const touchStartY = useRef(0);
  const trackingRef = useRef(false);
  const isDraggingRef = useRef(false);
  const animatingRef = useRef(false);
  // Evita que el click que genera el navegador al terminar un swipe abra el
  // visor de fotos por accidente.
  const suppressPhotoClickRef = useRef(false);

  const openPhotoViewer = useCallback((photo) => {
    if (suppressPhotoClickRef.current) return;
    const hasPhotos = Array.isArray(photo?.photos) && photo.photos.length > 0;
    if (!hasPhotos && !photo?.src && photo?.mode !== 'day') return;
    setCompareOpen(false);
    setViewerPhoto(photo);
  }, []);

  // El carrusel clipea los paneles vecinos a la altura del panel actual para
  // que una planta con más contenido no deje un hueco blanco debajo.
  const [panelHeight, setPanelHeight] = useState(0);
  const centerPanelRef = useRef(null);
  useLayoutEffect(() => {
    const el = centerPanelRef.current;
    if (!el) return undefined;
    const update = () => setPanelHeight(el.getBoundingClientRect().height);
    update();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', update);
      return () => window.removeEventListener('resize', update);
    }
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, [plant?.id, isDesktop]);

  const ambienteFor = useCallback((target) => (
    target?.ambienteId ? userData?.plants?.ambientes?.[target.ambienteId] || null : null
  ), [userData?.plants?.ambientes]);

  const goToSiblingPlant = useCallback((direction, { wrap = false } = {}) => {
    if (!siblingPosition) return false;
    const count = siblingPlants.length;
    const targetIndex = wrap
      ? (siblingPosition.index + direction + count) % count
      : siblingPosition.index + direction;
    const target = siblingPlants[targetIndex];
    if (!target) return false;
    // `replace` evita llenar el historial con cada planta que se recorre.
    navigate(paths.plant(target.id), { replace: true, state: location.state });
    return true;
  }, [location.state, navigate, siblingPlants, siblingPosition]);

  const canStartCarousel = (event) => {
    if (!siblingPosition || actionAnchorEl || showProfilePhotoSelector || animatingRef.current) return false;
    if (event.touches?.length !== 1) return false;
    return !event.target?.closest?.(
      '[data-no-plant-swipe], [role="dialog"], [role="menu"], input, textarea, select, [contenteditable="true"], canvas, .apexcharts-canvas'
    );
  };

  const handleCarouselTouchStart = (event) => {
    if (!canStartCarousel(event)) {
      trackingRef.current = false;
      return;
    }
    trackingRef.current = true;
    isDraggingRef.current = false;
    suppressPhotoClickRef.current = false;
    touchStartX.current = event.touches[0].clientX;
    touchStartY.current = event.touches[0].clientY;
  };

  const handleCarouselTouchMove = (event) => {
    if (!trackingRef.current || event.touches.length !== 1) return;
    const dx = event.touches[0].clientX - touchStartX.current;
    const dy = event.touches[0].clientY - touchStartY.current;
    if (!isDraggingRef.current && Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy)) {
      isDraggingRef.current = true;
      suppressPhotoClickRef.current = true;
    }
    if (!isDraggingRef.current) return;

    const w = panelWRef.current;
    if (!w) return;
    const edge = w * 0.18;
    const min = hasNext ? -w * 2 : -w - edge;
    const max = hasPrev ? 0 : -w + edge;
    panX.set(Math.max(min, Math.min(max, -w + dx)));
  };

  const handleCarouselTouchEnd = () => {
    if (!trackingRef.current) return;
    trackingRef.current = false;
    if (!isDraggingRef.current) return;
    isDraggingRef.current = false;

    // El click sintético del swipe se dispara inmediatamente después del
    // touchend; se libera la supresión un instante más tarde.
    window.setTimeout(() => { suppressPhotoClickRef.current = false; }, 400);

    const w = panelWRef.current;
    if (!w) return;
    const offset = panX.get() + w;
    const threshold = w * 0.3;
    const spring = { type: 'spring', stiffness: 200, damping: 28 };

    if (offset < -threshold && hasNext) {
      animatingRef.current = true;
      animate(panX, -w * 2, spring).then(() => {
        animatingRef.current = false;
        goToSiblingPlant(1);
      });
    } else if (offset > threshold && hasPrev) {
      animatingRef.current = true;
      animate(panX, 0, spring).then(() => {
        animatingRef.current = false;
        goToSiblingPlant(-1);
      });
    } else {
      animate(panX, -w, { type: 'spring', stiffness: 300, damping: 30 });
    }
  };

  const cancelCarouselTouch = () => {
    trackingRef.current = false;
    if (!isDraggingRef.current) return;
    isDraggingRef.current = false;
    animate(panX, -panelWRef.current, { type: 'spring', stiffness: 300, damping: 30 });
  };

  // Vuelve al día de referencia: hoy en plantas activas y el día de cosecha en
  // archivadas. Se usa con H y con doble tap en el WeekStrip.
  const goToToday = useCallback(() => {
    const target = (plant?.isArchived && getArchivedPlantDay(plant)) || new Date();
    target.setHours(0, 0, 0, 0);
    setSelectedDay(target);
  }, [plant]);

  // Navegación por día con el teclado (← / →). Con Shift, salta una semana.
  // Shift + ↑/↓ se mueven al último día de la etapa siguiente/anterior.
  // H vuelve al día de referencia (hoy o cosecha). En el visor de fotos del
  // día, Tab abre/cierra la comparación con el ambiente vecino (solo desktop).
  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.defaultPrevented) return;
      const isDayNavigation = event.key === 'ArrowLeft' || event.key === 'ArrowRight';
      const isNextStage = event.key === 'ArrowUp' && event.shiftKey;
      const isPreviousStage = event.key === 'ArrowDown' && event.shiftKey;
      const isGoToToday = String(event.key).toLowerCase() === 'h';
      const isCompareToggle = event.key === 'Tab' && !event.shiftKey;
      if (
        !isDayNavigation
        && !isNextStage
        && !isPreviousStage
        && !isGoToToday
        && !isCompareToggle
      ) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (isCompareToggle && event.repeat) return;
      // La página queda montada detrás de un wizard: no secuestrar sus flechas.
      if (isWizardOpen()) return;
      if (location.pathname !== paths.plant(plantId)) return;
      if (actionAnchorEl || showProfilePhotoSelector) return;
      // El visor de fotos del día deja pasar ←/→ para cambiar de día; los
      // visores de fotos de perfil no mueven el día que está detrás.
      const isDayPhotoViewer = viewerPhoto?.mode === 'day';
      if (viewerPhoto && !isDayPhotoViewer) return;

      if (isCompareToggle) {
        if (!isDayPhotoViewer) return;
        // Cerrar siempre se puede; abrir requiere un ambiente vecino con una
        // planta en cultivo y la función habilitada en desktop.
        if (!compareOpen && !(isDesktop && compareTarget)) return;
        event.preventDefault();
        setCompareOpen((prev) => !prev);
        return;
      }

      if (!isDayPhotoViewer) {
        const el = document.activeElement;
        const tag = el?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el?.isContentEditable) return;
        if (el?.closest?.('[role="dialog"], [role="menu"], [role="tablist"], [role="slider"], [role="listbox"], [role="radiogroup"]')) return;
      }

      event.preventDefault();
      setChartHighlightToken((token) => token + 1);
      if (isGoToToday) {
        goToToday();
        return;
      }
      if (isNextStage) {
        setSelectedDay((prev) => getNextStageLastDay(plant, prev) || prev);
        return;
      }
      if (isPreviousStage) {
        setSelectedDay((prev) => getPreviousStageLastDay(plant, prev) || prev);
        return;
      }

      const step = event.shiftKey ? 7 : 1;
      const delta = (event.key === 'ArrowRight' ? 1 : -1) * step;
      setSelectedDay((prev) => {
        const next = new Date(prev);
        next.setHours(0, 0, 0, 0);
        next.setDate(next.getDate() + delta);
        return next;
      });
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [location.pathname, plantId, plant, actionAnchorEl, showProfilePhotoSelector, viewerPhoto, goToToday, isDesktop, compareOpen, compareTarget]);

  // Esc o la tecla de borrar (Backspace/Delete) vuelven a la pantalla anterior,
  // con el mismo destino que el botón atrás del AppBar: `state.from` (conserva
  // tab/búsqueda del jardín) o, si no existe, el padre declarado en el
  // manifiesto (`/plantas`).
  const goBackToGarden = useCallback(() => {
    const from = isSafeInternalPath(location.state?.from)
      ? location.state.from
      : paths.plants;
    navigate(from, {
      state: {
        ...backNavigationState(),
        ...(plant?.id ? { focusPlantId: plant.id } : {}),
      },
    });
  }, [location.state, navigate, plant?.id]);

  useEffect(() => {
    const onKeyDown = (event) => {
      if (!BACK_KEYS.includes(event.key) || event.defaultPrevented) return;
      if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
      // La página queda montada detrás de un wizard: el teclado pertenece al
      // wizard (Esc retrocede un paso y Delete/Backspace borran en sus campos).
      if (isWizardOpen()) return;
      if (location.pathname !== paths.plant(plantId)) return;
      // Los overlays de la página manejan su propio Esc.
      if (actionAnchorEl || showProfilePhotoSelector || viewerPhoto) return;
      if (isTypingTarget(document.activeElement)) return;
      if (document.activeElement?.closest?.(
        '.MuiPickersPopper-root, .MuiPopover-root, .MuiModal-root, .swal2-container, '
        + '[role="dialog"], [role="menu"], [role="listbox"]'
      )) return;

      event.preventDefault();
      goBackToGarden();
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    location.pathname,
    plantId,
    actionAnchorEl,
    showProfilePhotoSelector,
    viewerPhoto,
    goBackToGarden,
  ]);

  // Al cambiar de planta, el foco queda en el título: la pantalla vuelve a
  // empezar desde la identidad de la planta nueva y el siguiente Tab sigue
  // recorriendo el ambiente.
  const pendingTitleFocusRef = useRef(false);
  useEffect(() => {
    if (!pendingTitleFocusRef.current) return;
    pendingTitleFocusRef.current = false;
    document.querySelector('[data-plant-title]')?.focus();
  }, [plant?.id]);

  // Navegación entre plantas del mismo ambiente con Tab (solo desktop).
  // Tab avanza y Shift+Tab retrocede, con wrap-around. En mobile el carrusel se
  // maneja con swipe, así que Tab conserva su comportamiento nativo.
  const handlePlantTab = useCallback((direction) => {
    // La página queda montada detrás de un wizard: no secuestrar su Tab.
    if (location.pathname !== paths.plant(plantId)) return false;
    // Sin hermanas (archivada, única en el ambiente) Tab sigue siendo Tab.
    if (!siblingPosition) return false;
    if (actionAnchorEl || showProfilePhotoSelector || viewerPhoto) return false;

    const moved = goToSiblingPlant(direction, { wrap: true });
    if (moved) pendingTitleFocusRef.current = true;
    return moved;
  }, [
    location.pathname,
    plantId,
    siblingPosition,
    actionAnchorEl,
    showProfilePhotoSelector,
    viewerPhoto,
    goToSiblingPlant,
  ]);

  useTabKeyNavigation({ enabled: isDesktop, onTab: handlePlantTab });

  const {
    selectedKey,
    isFuture,
    getDayStageColor,
    dayLogData,
    timeline,
    stageRanges,
    dayActions,
  } = usePlantDayData(plant, selectedDay);

  // El visor de fotos del día sigue al día seleccionado: al navegar con las
  // flechas se muestra la toma equivalente del nuevo día (mismo slot). La
  // etapa y el día dentro de la etapa salen del mismo helper que usa el modo
  // comparación, para que ambos paneles cuenten igual.
  const resolvedViewerPhoto = useMemo(() => {
    if (!viewerPhoto) return null;
    if (viewerPhoto.mode !== 'day') return viewerPhoto;

    const slot = PHOTO_SHOTS[viewerPhoto.slotIndex] || PHOTO_SHOTS[0];
    const photo = getDayPhotoSlots(plant?.images, selectedKey)[viewerPhoto.slotIndex] || null;
    const src = photo ? (photo.url || photo.thumbUrl || photo.dataUrl) : null;
    const stageInfo = getStageDayInfo(plant, selectedKey);

    return {
      src,
      title: selectedKey,
      titleDetail: buildStageDayDetail(stageInfo),
      titleAccent: stageInfo?.color || undefined,
      subtitle: [slot.label, plant?.name].filter(Boolean).join(' · '),
      alt: `${slot.label} de ${plant?.name || ''}`,
      emptyMessage: `No hay toma ${slot.label} para el ${selectedKey}`,
    };
  }, [viewerPhoto, plant, selectedKey]);

  // Foto de la planta vecina para el segundo panel. La fecha se recalcula con
  // cada día seleccionado: se mantiene la misma etapa y el mismo día dentro de
  // la etapa, aunque la fecha calendario sea distinta. Si la planta todavía no
  // llegó (o ya pasó) ese día, el panel muestra el motivo y queda sin foto.
  const resolvedComparePhoto = useMemo(() => {
    if (!compareOpen || !compareTarget?.plant || viewerPhoto?.mode !== 'day') return null;

    const slotIndex = viewerPhoto.slotIndex;
    const slot = PHOTO_SHOTS[slotIndex] || PHOTO_SHOTS[0];
    const targetPlant = compareTarget.plant;
    const mapping = mapStageDayToPlant(plant, selectedKey, targetPlant);
    const base = {
      src: null,
      title: 'Sin fecha',
      titleDetail: null,
      titleAccent: mapping?.color || undefined,
      subtitle: [slot.label, targetPlant.name, `Ambiente ${compareTarget.ambiente.number}`]
        .filter(Boolean)
        .join(' · '),
      alt: `${slot.label} de ${targetPlant.name}`,
      emptyMessage: '',
    };

    if (!mapping) {
      return {
        ...base,
        titleDetail: 'Sin etapa comparable',
        emptyMessage: `No hay una etapa comparable para el ${selectedKey}`,
      };
    }

    if (mapping.missing === 'stage') {
      return {
        ...base,
        titleDetail: `Día ${mapping.days} · ${mapping.stage} (sin iniciar)`,
        emptyMessage: `La ${targetPlant.name} todavía no inició ${mapping.stage}`,
      };
    }

    if (mapping.missing === 'day') {
      return {
        ...base,
        titleDetail: `Día ${mapping.days} · ${mapping.stage} (fuera de la etapa)`,
        emptyMessage: `La ${targetPlant.name} ya pasó el día ${mapping.days} de ${mapping.stage}`,
      };
    }

    const photo = getDayPhotoSlots(targetPlant.images, mapping.dateKey)[slotIndex] || null;
    const src = photo ? (photo.url || photo.thumbUrl || photo.dataUrl) : null;

    return {
      ...base,
      src,
      title: mapping.dateKey,
      titleDetail: buildStageDayDetail(mapping),
      emptyMessage: `No hay toma ${slot.label} para el ${mapping.dateKey}`,
    };
  }, [compareOpen, compareTarget, viewerPhoto, plant, selectedKey]);

  // Texto de ayuda para descubrir el atajo. Solo en desktop, que es donde Tab
  // puede abrir la comparación.
  const compareShortcutHint = isDesktop
    && compareTarget
    && viewerPhoto?.mode === 'day'
    && !compareOpen
    ? `Tab · comparar con Ambiente ${compareTarget.ambiente.number}`
    : '';

  const isCurado = plant?.etapa === 'Curado' || plant?.etapa === 'Enfrascado';
  const canChangeStage = !!plant && !plant.isArchived && !isCurado;
  const ambiente = plant?.ambienteId
    ? userData?.plants?.ambientes?.[plant.ambienteId] || null
    : null;

  const handleSetProfilePhoto = (image, imageKey) => {
    setShowProfilePhotoSelector(false);
    updatePlant(
      plantId,
      {
        profilePhotoUrl: image.url || image.dataUrl,
        profilePhotoThumbUrl: image.thumbUrl || null,
        profilePhotoKey: imageKey,
        // Una elección manual también cuenta como la foto de esa semana: el
        // automático no la pisa hasta el lunes siguiente.
        profilePhotoMeta: { weekKey: getWeekStartKey(), key: imageKey },
      },
      { isArchived: plant.isArchived }
    )
      .then(() => { Swal.fire({ icon: 'success', title: 'Foto actualizada', timer: 1500 }); })
      .catch(() => Swal.fire({ icon: 'error', title: 'Error' }));
  };

  if (!plant) {
    return <Layout><Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '50vh' }}><Typography variant="h6" color="text.secondary">Cargando...</Typography></Box></Layout>;
  }

  const openAction = (tipo) => {
    const routeMap = {
      foto: () => paths.plantPhoto(plant.id),
      log: () => paths.plantLog(plant.id),
      solucion: () => paths.plantSolution(plant.id),
      insecticida: () => paths.plantInsecticide(plant.id),
      aditivo: () => paths.plantAdditive(plant.id),
      poda: () => paths.plantPruning(plant.id),
      transplante: () => paths.plantTransplant(plant.id),
      ambiente: () => paths.plantEnvironment(plant.id),
    };
    navigate((routeMap[tipo] || routeMap.solucion)());
  };

  // El recordatorio del header abre Aditivo foliar con todo el ambiente
  // preseleccionado y el aditivo que corresponde a esta semana ya elegido.
  const openFoliarWizard = (targetPlant = plant) => {
    if (!targetPlant?.id) return;
    const additiveId = foliarStateById[targetPlant.id]?.due?.[0]?.id;
    navigate(paths.plantAdditive(targetPlant.id, {
      scope: 'ambiente',
      ...(additiveId ? { additiveId } : {}),
    }));
  };

  // Un único nodo para desktop y mobile: evita que las dos ramas del layout
  // queden con props distintas al tocar el visor.
  const photoViewerNode = (
    <PhotoViewerDialog
      open={Boolean(resolvedViewerPhoto)}
      onClose={closePhotoViewer}
      photos={resolvedViewerPhoto?.photos}
      index={resolvedViewerPhoto?.index}
      src={resolvedViewerPhoto?.src}
      title={resolvedViewerPhoto?.title}
      titleDetail={resolvedViewerPhoto?.titleDetail}
      titleAccent={resolvedViewerPhoto?.titleAccent}
      subtitle={resolvedViewerPhoto?.subtitle}
      alt={resolvedViewerPhoto?.alt}
      emptyMessage={resolvedViewerPhoto?.emptyMessage}
      dayNavigation={viewerPhoto?.mode === 'day'}
      compare={resolvedComparePhoto}
      compareShortcutHint={compareShortcutHint}
    />
  );

  if (isDesktop) {
    return (
      <Layout title={plant.name} onBack={goBackToGarden}>
        <PlantDesktop
          plant={plant}
          ambiente={ambiente}
          foliarLabel={foliarStateById[plant.id]?.label || ''}
          foliarStatus={foliarStateById[plant.id]?.status || 'warning'}
          onFoliarClick={foliarStateById[plant.id]?.status === 'warning' ? () => openFoliarWizard(plant) : undefined}
          selectedDay={selectedDay}
          chartHighlightToken={chartHighlightToken}
          selectedKey={selectedKey}
          onDaySelect={setSelectedDay}
          getDayStageColor={getDayStageColor}
          dayLogData={dayLogData}
          dayActions={dayActions}
          isFuture={isFuture}
          canChangeStage={canChangeStage}
          onChangeStage={() => navigate(paths.plantStage(plant.id))}
          onChangeProfilePhoto={() => setShowProfilePhotoSelector(true)}
          onAction={openAction}
          onWeight={(tipo) => navigate(paths.plantWeight(plant.id, tipo))}
          onArchive={() => navigate(paths.plantArchive(plant.id))}
          stageRanges={stageRanges}
          timeline={timeline}
          siblingPosition={siblingPosition}
          onPreviousPlant={() => goToSiblingPlant(-1)}
          onNextPlant={() => goToSiblingPlant(1)}
          onOpenPhoto={openPhotoViewer}
        />

        {showProfilePhotoSelector && (
          <PlantProfilePhotoDialog
            open={showProfilePhotoSelector}
            onClose={() => setShowProfilePhotoSelector(false)}
            plant={plant}
            onSelect={handleSetProfilePhoto}
            onPreview={openPhotoViewer}
          />
        )}

        {photoViewerNode}
      </Layout>
    );
  }

  return (
    <Layout title={plant.name} onBack={goBackToGarden}>
      <Box
        onTouchStart={handleCarouselTouchStart}
        onTouchMove={handleCarouselTouchMove}
        onTouchEnd={handleCarouselTouchEnd}
        onTouchCancel={cancelCarouselTouch}
      >
        <Box
          ref={containerRef}
          sx={{
            overflow: 'hidden',
            height: panelHeight ? `${panelHeight}px` : undefined,
            transition: 'height 220ms ease',
          }}
        >
          <motion.div
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              width: panelW * 3,
              x: panX,
              willChange: 'transform',
            }}
          >
            <Box
              sx={{ width: panelW, minWidth: panelW, flexShrink: 0, pointerEvents: 'none' }}
              aria-hidden="true"
              inert=""
            >
              {prevPlant && (
                <MobilePlantPanel
                  plant={prevPlant}
                  ambiente={ambienteFor(prevPlant)}
                  foliarLabel={foliarStateById[prevPlant.id]?.label || ''}
                  foliarStatus={foliarStateById[prevPlant.id]?.status || 'warning'}
                  onFoliarClick={foliarStateById[prevPlant.id]?.status === 'warning' ? () => openFoliarWizard(prevPlant) : undefined}
                  selectedDay={selectedDay}
                  onDaySelect={setSelectedDay}
                  onGoToToday={goToToday}
                  onChangeProfilePhoto={() => setShowProfilePhotoSelector(true)}
                  onOpenActionMenu={(e) => setActionAnchorEl(e.currentTarget)}
                  onOpenPhoto={openPhotoViewer}
                  compact
                />
              )}
            </Box>

            <Box ref={centerPanelRef} sx={{ width: panelW, minWidth: panelW, flexShrink: 0 }}>
              <MobilePlantPanel
                plant={plant}
                ambiente={ambiente}
                foliarLabel={foliarStateById[plant.id]?.label || ''}
                foliarStatus={foliarStateById[plant.id]?.status || 'warning'}
                onFoliarClick={foliarStateById[plant.id]?.status === 'warning' ? () => openFoliarWizard(plant) : undefined}
                selectedDay={selectedDay}
                chartHighlightToken={chartHighlightToken}
                onDaySelect={setSelectedDay}
                onGoToToday={goToToday}
                onChangeProfilePhoto={() => setShowProfilePhotoSelector(true)}
                onOpenActionMenu={(e) => setActionAnchorEl(e.currentTarget)}
                onOpenPhoto={openPhotoViewer}
              />
            </Box>

            <Box
              sx={{ width: panelW, minWidth: panelW, flexShrink: 0, pointerEvents: 'none' }}
              aria-hidden="true"
              inert=""
            >
              {nextPlant && (
                <MobilePlantPanel
                  plant={nextPlant}
                  ambiente={ambienteFor(nextPlant)}
                  foliarLabel={foliarStateById[nextPlant.id]?.label || ''}
                  foliarStatus={foliarStateById[nextPlant.id]?.status || 'warning'}
                  onFoliarClick={foliarStateById[nextPlant.id]?.status === 'warning' ? () => openFoliarWizard(nextPlant) : undefined}
                  selectedDay={selectedDay}
                  onDaySelect={setSelectedDay}
                  onGoToToday={goToToday}
                  onChangeProfilePhoto={() => setShowProfilePhotoSelector(true)}
                  onOpenActionMenu={(e) => setActionAnchorEl(e.currentTarget)}
                  onOpenPhoto={openPhotoViewer}
                  compact
                />
              )}
            </Box>
          </motion.div>
        </Box>
      </Box>

      <Popover
        open={Boolean(actionAnchorEl)}
        anchorEl={actionAnchorEl}
        onClose={() => setActionAnchorEl(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
        transformOrigin={{ vertical: 'top', horizontal: 'center' }}
        slotProps={{ paper: { sx: { borderRadius: 3, mt: 0.75, width: 250, p: 1 } } }}
      >
        <Box sx={{ display: 'flex', flexDirection: 'column' }}>
          {[
            { key: 'solucion', label: 'Nueva solución', icon: <WaterDropIcon sx={{ fontSize: 20 }} />, color: '#00BCD4', onClick: () => openAction('solucion') },
            { key: 'aditivo', label: 'Aditivo foliar', icon: <SpaIcon sx={{ fontSize: 20 }} />, color: '#7CB342', onClick: () => openAction('aditivo') },
            { key: 'insecticida', label: 'Insecticida', icon: <BugReportIcon sx={{ fontSize: 20 }} />, color: '#FF5722', onClick: () => openAction('insecticida') },
            { key: 'poda', label: 'Poda', icon: <ContentCutIcon sx={{ fontSize: 20 }} />, color: '#4CAF50', onClick: () => openAction('poda') },
            { key: 'transplante', label: 'Transplante', icon: <SwapHorizIcon sx={{ fontSize: 20 }} />, color: '#2196F3', onClick: () => openAction('transplante') },
            { key: 'ambiente', label: 'Cambiar ambiente', icon: <MeetingRoomOutlinedIcon sx={{ fontSize: 20 }} />, color: '#3f51b5', onClick: () => openAction('ambiente') },
          ].map((act) => (
            <PressableRow
              key={act.key}
              onClick={() => {
                setActionAnchorEl(null);
                act.onClick();
              }}
              leading={<Box sx={{ color: act.color, display: 'flex' }}>{act.icon}</Box>}
              title={act.label}
              sx={{ minHeight: 48, px: 1.5 }}
            />
          ))}
        </Box>
      </Popover>

      {showProfilePhotoSelector && (
        <PlantProfilePhotoDialog
          open={showProfilePhotoSelector}
          onClose={() => setShowProfilePhotoSelector(false)}
          plant={plant}
          onSelect={handleSetProfilePhoto}
          onPreview={openPhotoViewer}
        />
      )}

      {photoViewerNode}
    </Layout>
  );
};

export default Plant;
