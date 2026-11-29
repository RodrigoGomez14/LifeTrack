import React, { useEffect, useRef, useState } from 'react';
import { Box, Typography, SvgIcon, ButtonBase, Skeleton, Tooltip } from '@mui/material';
import { useTheme, alpha } from '@mui/material/styles';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import SpaIcon from '@mui/icons-material/Spa';
import GrassIcon from '@mui/icons-material/Grass';
import LocalFloristIcon from '@mui/icons-material/LocalFlorist';
import ParkIcon from '@mui/icons-material/Park';
import ForestIcon from '@mui/icons-material/Forest';
import WavesIcon from '@mui/icons-material/Waves';
import { calculateDaysInStage, getDryingSummary } from './plantsHelpers';

export const CannabisIcon = (props) => (
  <SvgIcon {...props} viewBox="0 0 512 512" sx={{ fill: 'none', stroke: 'currentColor', strokeWidth: 36, ...props.sx }}>
    <path d="M256 0c5.3 0 10.3 2.7 13.3 7.1c15.8 23.5 36.7 63.7 49.2 109c7.2 26.4 11.8 55.2 10.4 84c11.5-8.8 23.7-16.7 35.8-23.6c41-23.3 84.4-36.9 112.2-42.5c5.2-1 10.7 .6 14.4 4.4s5.4 9.2 4.4 14.5c-5.6 27.7-19.3 70.9-42.7 111.7c-9.1 15.9-19.9 31.7-32.4 46.3c27.8 6.6 52.4 17.3 67.2 25.5c5.1 2.8 8.2 8.2 8.2 14s-3.2 11.2-8.2 14c-15.2 8.4-40.9 19.5-69.8 26.1c-20.2 4.6-42.9 7.2-65.2 4.6l8.3 33.1c1.5 6.1-.6 12.4-5.5 16.4s-11.6 4.6-17.2 1.9L280 417.2l0 70.8c0 13.3-10.7 24-24 24s-24-10.7-24-24l0-70.8-58.5 29.1c-5.6 2.8-12.3 2.1-17.2-1.9s-7-10.3-5.5-16.4l8.3-33.1c-22.2 2.6-45 0-65.2-4.6c-28.9-6.6-54.6-17.6-69.8-26.1c-5.1-2.8-8.2-8.2-8.2-14s3.2-11.2 8.2-14c14.8-8.2 39.4-18.8 67.2-25.5C78.9 296.3 68.1 280.5 59 264.6c-23.4-40.8-37.1-84-42.7-111.7c-1.1-5.2 .6-10.7 4.4-14.5s9.2-5.4 14.4-4.4c27.9 5.5 71.2 19.2 112.2 42.5c12.1 6.9 24.3 14.7 35.8 23.6c-1.4-28.7 3.1-57.6 10.4-84c12.5-45.3 33.4-85.5 49.2-109c3-4.4 8-7.1 13.3-7.1z" />
  </SvgIcon>
);

export const STAGES = [
  { key: 'Germinacion', label: 'Germinacion', icon: SpaIcon, color: '#8e24aa', order: 0 },
  { key: 'Vegetativo', label: 'Vegetativo', icon: GrassIcon, color: '#43a047', order: 1 },
  { key: 'Floracion', label: 'Floracion', icon: LocalFloristIcon, color: '#e53935', order: 2 },
  { key: 'Lavado de Raices', label: 'Lavado de Raices', icon: WavesIcon, color: '#00acc1', order: 3 },
  { key: 'Secado', label: 'Secado', icon: ParkIcon, color: '#fb8c00', order: 4 },
  { key: 'Curado', label: 'Curado', icon: ForestIcon, color: '#546e7a', order: 5 },
];

// Cada ambiente aloja hasta 4 plantas. Los lugares libres se muestran como
// placeholders para que el jardín conserve siempre la misma grilla visual.
export const PLANT_SLOTS_PER_AMBIENTE = 4;

/**
 * Lugar libre de un ambiente. Sigue la forma del PlantTile (cuadrado, mismo
 * radio) pero en clave de esqueleto: borde punteado e indicios de nombre/etapa.
 * No es interactivo ni entra en la navegación por teclado.
 */
export const PlantTileSkeleton = ({ color }) => {
  const theme = useTheme();
  const tint = color || theme.palette.text.secondary;

  return (
    <Box
      aria-hidden
      data-free-plant-slot
      sx={{
        width: '100%',
        aspectRatio: '1 / 1',
        position: 'relative',
        borderRadius: 3,
        overflow: 'hidden',
        border: `1px dashed ${alpha(tint, 0.3)}`,
        bgcolor: alpha(tint, 0.05),
      }}
    >
      <Box
        sx={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          pb: 5,
        }}
      >
        <CannabisIcon sx={{ fontSize: { xs: 40, md: 48 }, color: alpha(tint, 0.22) }} />
      </Box>

      <Box
        sx={{
          position: 'absolute',
          left: 8,
          right: 8,
          bottom: { xs: 10, md: 12 },
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 0.7,
        }}
      >
        <Skeleton
          variant="rounded"
          width="58%"
          height={12}
          sx={{ borderRadius: 1, bgcolor: alpha(tint, 0.16) }}
        />
        <Skeleton
          variant="rounded"
          width={62}
          height={18}
          sx={{ borderRadius: 999, bgcolor: alpha(tint, 0.16) }}
        />
      </Box>
    </Box>
  );
};

export const ToolCircle = ({ icon, label, onClick, color }) => {
  const theme = useTheme();
  return (
    <Box onClick={onClick} sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 0.5, cursor: 'pointer', flex: '1 1 60px', maxWidth: 72 }}>
      <Box sx={{ width: 52, height: 52, borderRadius: '50%', bgcolor: alpha(color || theme.palette.primary.main, 0.1), display: 'flex', alignItems: 'center', justifyContent: 'center', color: color || theme.palette.primary.main, fontSize: 22, transition: '0.12s', '&:active': { transform: 'scale(0.95)' } }}>
        {icon}
      </Box>
      <Typography variant="caption" sx={{ fontWeight: 500, fontSize: 10, textAlign: 'center', lineHeight: 1.2, maxWidth: 72 }}>
        {label}
      </Typography>
    </Box>
  );
};

/**
 * Recordatorio de foliar pendiente con jerarquía de alerta. Es una pill que se
 * ajusta a su contenido para no empujar el indicador de planta (1/3) a otra fila.
 * Si recibe `onClick`, se comporta como botón.
 */
export const FoliarReminderBanner = ({ label, compact = false, onClick, status = 'warning', sx }) => {
  const theme = useTheme();
  if (!label) return null;

  const isDone = status === 'done';
  const accent = isDone ? theme.palette.success.main : theme.palette.warning.main;
  const accentLight = isDone ? theme.palette.success.light : theme.palette.warning.light;
  const interactive = typeof onClick === 'function';
  const Component = interactive ? ButtonBase : Box;
  const interactiveSx = interactive
    ? {
      cursor: 'pointer',
      pointerEvents: 'auto',
      textAlign: 'left',
      transition: 'background-color 120ms ease, border-color 120ms ease',
      '&:hover': {
        bgcolor: alpha(accent, compact ? 0.28 : 0.2),
        borderColor: accentLight,
      },
      '&:active': { transform: 'scale(0.99)' },
      '&.Mui-focusVisible': {
        outline: `2px solid ${accentLight}`,
        outlineOffset: 2,
      },
    }
    : {};

  return (
    <Component
      {...(interactive
        ? { onClick, title: isDone ? 'Foliar aplicado' : 'Abrir Aditivo foliar' }
        : { role: 'status' })}
      sx={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: compact ? 0.75 : 1,
        maxWidth: '100%',
        minWidth: 0,
        px: compact ? 1.1 : 1.5,
        py: compact ? 0.45 : 0.6,
        borderRadius: 999,
        bgcolor: alpha(accent, compact ? 0.2 : 0.12),
        border: `1px solid ${alpha(accent, 0.6)}`,
        color: accentLight,
        ...interactiveSx,
        ...sx,
      }}
    >
      {isDone
        ? <CheckCircleIcon sx={{ fontSize: compact ? 18 : 20, color: accentLight, flexShrink: 0 }} />
        : <WarningAmberIcon sx={{ fontSize: compact ? 18 : 20, color: accentLight, flexShrink: 0 }} />}
      <Typography
        noWrap
        sx={{
          minWidth: 0,
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          fontWeight: 800,
          fontSize: compact ? '0.76rem' : '0.82rem',
          lineHeight: 1.2,
          color: accentLight,
        }}
      >
        {label}
      </Typography>
    </Component>
  );
};

/**
 * Pesajes de una planta cosechada. En desktop son dos chips que acompañan al
 * nombre en la primera fila del header (húmedo primero, seco después); en
 * mobile se usa la variante compacta sobre la foto del hero.
 */
export const HarvestWeights = ({ pesoHumedo, pesoSeco, compact = false, sx }) => {
  const theme = useTheme();
  const wetColor = theme.palette.mode === 'dark' ? '#4FC3F7' : '#0277BD';
  const dryColor = theme.palette.mode === 'dark' ? '#FFB74D' : '#E65100';
  const formatWeight = (value) => (
    value != null && value !== '' ? `${value} g` : '—'
  );

  if (compact) {
    return (
      <Box
        role="group"
        aria-label="Pesajes de la planta"
        sx={{ display: 'flex', alignItems: 'flex-start', gap: 2, minWidth: 0, ...sx }}
      >
        <Box>
          <Typography
            sx={{
              fontSize: 16,
              fontWeight: 800,
              lineHeight: 1,
              color: 'rgba(255,255,255,0.92)',
              textShadow: '0 1px 6px rgba(0,0,0,0.6)',
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            {formatWeight(pesoHumedo)}
          </Typography>
          <Typography sx={{ mt: 0.35, fontSize: 8.5, fontWeight: 700, letterSpacing: 0.8, lineHeight: 1, color: 'rgba(255,255,255,0.62)', textShadow: '0 1px 4px rgba(0,0,0,0.6)' }}>
            PESO HÚMEDO
          </Typography>
        </Box>
        <Box>
          <Typography
            sx={{
              fontSize: 18,
              fontWeight: 800,
              lineHeight: 1,
              color: '#FFB74D',
              textShadow: '0 1px 6px rgba(0,0,0,0.6)',
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            {formatWeight(pesoSeco)}
          </Typography>
          <Typography sx={{ mt: 0.35, fontSize: 8.5, fontWeight: 700, letterSpacing: 0.8, lineHeight: 1, color: 'rgba(255,255,255,0.62)', textShadow: '0 1px 4px rgba(0,0,0,0.6)' }}>
            PESO SECO
          </Typography>
        </Box>
      </Box>
    );
  }

  return (
    <Box
      role="group"
      aria-label="Pesajes de la planta"
      sx={{
        display: 'flex',
        alignItems: 'flex-start',
        gap: 3,
        flexShrink: 0,
        ...sx,
      }}
    >
      <Box>
        <Typography
          sx={{
            fontSize: '1.45rem',
            fontWeight: 800,
            lineHeight: 1,
            color: wetColor,
            fontVariantNumeric: 'tabular-nums',
          }}
        >
          {formatWeight(pesoHumedo)}
        </Typography>
        <Typography sx={{ mt: 0.4, fontSize: 9.5, fontWeight: 700, letterSpacing: 0.9, lineHeight: 1, color: 'text.secondary' }}>
          PESO HÚMEDO
        </Typography>
      </Box>
      <Box>
        <Typography
          sx={{
            fontSize: '1.55rem',
            fontWeight: 800,
            lineHeight: 1,
            color: dryColor,
            fontVariantNumeric: 'tabular-nums',
          }}
        >
          {formatWeight(pesoSeco)}
        </Typography>
        <Typography sx={{ mt: 0.4, fontSize: 9.5, fontWeight: 700, letterSpacing: 0.9, lineHeight: 1, color: 'text.secondary' }}>
          PESO SECO
        </Typography>
      </Box>
    </Box>
  );
};

const formatWeightValue = (value) => (value != null ? `${value} g` : '—');

// Extremo de la barra de secado: valor grande + etiqueta + subtexto opcional.
const DryingEndpoint = ({ align = 'left', color, label, value, sub, compact }) => (
  <Box sx={{ textAlign: align, minWidth: 0, flexShrink: 0 }}>
    <Typography
      sx={{
        fontSize: compact ? '1.05rem' : '1.55rem',
        fontWeight: 800,
        lineHeight: 1,
        color,
        fontVariantNumeric: 'tabular-nums',
      }}
    >
      {formatWeightValue(value)}
    </Typography>
    <Typography
      sx={{
        mt: compact ? 0.35 : 0.4,
        fontSize: compact ? 8.5 : 9.5,
        fontWeight: 700,
        letterSpacing: 0.9,
        lineHeight: 1,
        color: 'text.secondary',
        whiteSpace: 'nowrap',
      }}
    >
      {label}
    </Typography>
    {sub && (
      <Typography
        sx={{
          mt: 0.3,
          fontSize: compact ? 8 : 9,
          fontWeight: 600,
          lineHeight: 1,
          color: 'text.disabled',
          whiteSpace: 'nowrap',
        }}
      >
        {sub}
      </Typography>
    )}
  </Box>
);

/**
 * Barra de vida del secado. Va del peso húmedo inicial (izquierda) al peso seco
 * (derecha), que mientras no haya cierre real se muestra estimado al 22%.
 * Cada pesaje diario deja un punto en la barra y el avance se calcula por la
 * pérdida de agua respecto del objetivo estimado.
 */
export const DryingLifeBar = ({ plant, selectedDay = null, compact = false, sx }) => {
  const theme = useTheme();
  const wetColor = theme.palette.mode === 'dark' ? '#4FC3F7' : '#0277BD';
  const dryColor = theme.palette.mode === 'dark' ? '#FFB74D' : '#E65100';
  const summary = getDryingSummary(plant, selectedDay);
  const progressPercentage = Math.round(summary.percentage);
  const remainingPercentage = 100 - progressPercentage;
  const hasWet = summary.startWeight != null;
  const weighInCount = summary.markers.length;
  const dryValue = summary.actualDry ?? summary.estimatedDry;
  // El peso seco estimado todavía no existe como dato: se muestra translúcido
  // para diferenciarlo del cierre real.
  const dryValueColor = dryValue == null
    ? 'text.disabled'
    : summary.actualDry != null
      ? dryColor
      : alpha(dryColor, 0.55);
  const drySub = summary.actualDry != null
    ? (summary.estimatedDry != null ? `real · est. ${summary.estimatedDry} g` : 'real')
    : 'estimado';
  const showProgressLabel = summary.markers.length > 0 || summary.actualDry != null;
  const progressLabelPosition = progressPercentage <= 5
    ? { left: 0, transform: 'none' }
    : progressPercentage >= 95
      ? { left: '100%', transform: 'translateX(-100%)' }
      : { left: `${progressPercentage}%`, transform: 'translateX(-50%)' };

  return (
    <Box role="group" aria-label="Evolución del secado" sx={{ width: '100%', minWidth: 0, ...sx }}>
      <Box
        sx={{
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          gap: { xs: 1, md: 2 },
        }}
      >
        <DryingEndpoint
          color={hasWet ? wetColor : 'text.disabled'}
          label="PESO HÚMEDO"
          value={summary.startWeight}
          sub={compact ? null : 'inicial'}
          compact={compact}
        />

        <Box sx={{ textAlign: 'center', minWidth: 0, flexShrink: 0, px: 1, pt: 0.25 }}>
          {summary.dailyWeight != null && (
            <Typography
              sx={{
                fontSize: compact ? '1.2rem' : '1.6rem',
                fontWeight: 800,
                lineHeight: 1,
                color: 'text.primary',
                fontVariantNumeric: 'tabular-nums',
                whiteSpace: 'nowrap',
              }}
            >
              {formatWeightValue(summary.dailyWeight)}
            </Typography>
          )}
        </Box>

        <DryingEndpoint
          align="right"
          color={dryValueColor}
          label="PESO SECO"
          value={dryValue}
          sub={drySub}
          compact={compact}
        />
      </Box>

      <Box sx={{ position: 'relative', mt: compact ? 2.6 : 3, mx: 0.5 }}>
        {showProgressLabel && (
          <Typography
            sx={{
              position: 'absolute',
              top: compact ? -16 : -19,
              ...progressLabelPosition,
              fontSize: compact ? 10.5 : 12,
              fontWeight: 800,
              lineHeight: 1,
              color: 'text.primary',
              fontVariantNumeric: 'tabular-nums',
              whiteSpace: 'nowrap',
              zIndex: 3,
              pointerEvents: 'none',
            }}
          >
            {remainingPercentage}%
          </Typography>
        )}

        <Box
          role="progressbar"
          aria-label="Humedad restante del secado"
          aria-valuenow={remainingPercentage}
          aria-valuemin={0}
          aria-valuemax={100}
          sx={{
            height: compact ? 8 : 10,
            borderRadius: 999,
            overflow: 'hidden',
            bgcolor: alpha(dryColor, 0.16),
            boxShadow: `inset 0 0 0 1px ${alpha(dryColor, 0.18)}`,
          }}
        >
          <Box
            sx={{
              height: '100%',
              width: `${progressPercentage}%`,
              borderRadius: 999,
              background: `linear-gradient(90deg, ${wetColor} 0%, ${dryColor} 100%)`,
              transition: 'width 450ms cubic-bezier(0.4, 0, 0.2, 1)',
            }}
          />
        </Box>

        {summary.markers.map((marker, index) => {
          const isLatest = index === weighInCount - 1;
          const size = compact ? (isLatest ? 9 : 6) : (isLatest ? 11 : 8);
          return (
            <Tooltip
              key={marker.key || index}
              arrow
              title={`${marker.date || 'Sin fecha'} · ${marker.pesoHumedo} g`}
            >
              <Box
                aria-label={`${marker.date || 'Sin fecha'}: ${marker.pesoHumedo} gramos`}
                sx={{
                  position: 'absolute',
                  left: `${marker.percent}%`,
                  top: '50%',
                  transform: 'translate(-50%, -50%)',
                  width: size,
                  height: size,
                  borderRadius: '50%',
                  bgcolor: isLatest ? wetColor : theme.palette.background.paper,
                  border: `2px solid ${wetColor}`,
                  boxShadow: `0 0 0 1px ${alpha('#000', 0.35)}`,
                  cursor: 'help',
                  zIndex: 2,
                  transition: 'left 450ms cubic-bezier(0.4, 0, 0.2, 1)',
                }}
              />
            </Tooltip>
          );
        })}

        {summary.actualDry != null && (
          <Tooltip arrow title={`Cierre real · ${summary.actualDry} g`}>
            <Box
              aria-label={`Peso seco real: ${summary.actualDry} gramos`}
              sx={{
                position: 'absolute',
                left: '100%',
                top: '50%',
                transform: 'translate(-50%, -50%)',
                width: compact ? 11 : 14,
                height: compact ? 11 : 14,
                borderRadius: '3px',
                bgcolor: dryColor,
                border: '2px solid #fff',
                boxShadow: `0 0 0 1px ${alpha('#000', 0.4)}`,
                cursor: 'help',
                zIndex: 3,
              }}
            />
          </Tooltip>
        )}
      </Box>
    </Box>
  );
};

const PlantAvatar = ({ plant, stage, size = 44, iconSize = 20 }) => {
  // En un avatar de 44px no tiene sentido bajar la foto completa.
  const avatarUrl = plant.profilePhotoThumbUrl || plant.profilePhotoUrl;
  return (
    <Box sx={{ width: size, height: size, borderRadius: '50%', overflow: 'hidden', flexShrink: 0, bgcolor: 'action.hover' }}>
      {avatarUrl ? (
        <Box component="img" src={avatarUrl} sx={{ width: '100%', height: '100%', objectFit: 'cover' }} />
      ) : (
        <Box sx={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', bgcolor: alpha(stage.color, 0.15) }}>
          <CannabisIcon sx={{ fontSize: iconSize, color: '#fff' }} />
        </Box>
      )}
    </Box>
  );
};

const formatStageDays = (plant, stage) => {
  const daysInStage = calculateDaysInStage(plant, stage.key);
  const weeksInStage = daysInStage !== null ? Math.max(1, Math.floor((daysInStage - 1) / 7) + 1) : null;
  return `D ${String(daysInStage || 0).padStart(2, '0')}${weeksInStage !== null ? ` (S${weeksInStage})` : ''}`;
};

// `Enfrascado` es una etapa legacy que equivale a Curado.
const getPlantStage = (plant) => {
  const key = plant.etapa === 'Enfrascado' ? 'Curado' : plant.etapa;
  return STAGES.find((s) => s.key === key) || STAGES[0];
};

export const PlantRow = ({ plant, onClick, foliarPending = false, keyboardFocused = false, ...rest }) => {
  const stage = getPlantStage(plant);
  const subtitle = plant.isArchived ? 'Archivada' : stage.label;

  return (
    <ButtonBase
      onClick={onClick}
      {...rest}
      sx={{
        width: '100%',
        minHeight: 64,
        display: 'flex',
        alignItems: 'center',
        gap: 1.5,
        px: 1.5,
        py: 1,
        cursor: 'pointer',
        borderRadius: 2.5,
        textAlign: 'left',
        color: 'text.primary',
        transition: 'background-color 120ms ease',
        '&:active': { bgcolor: 'action.hover' },
        '@media (hover: hover)': { '&:hover': { bgcolor: 'action.hover' } },
        '&.Mui-focusVisible': { outline: '2px solid', outlineColor: 'primary.light', outlineOffset: -2 },
        ...(keyboardFocused && {
          outline: '2px solid',
          outlineColor: 'primary.light',
          outlineOffset: -2,
        }),
      }}
    >
      <PlantAvatar plant={plant} stage={stage} size={48} iconSize={22} />
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography variant="body2" sx={{ fontWeight: 700, lineHeight: 1.25, fontSize: '0.9rem' }} noWrap>
          {plant.name}
        </Typography>
        <Typography
          variant="caption"
          sx={{
            display: 'block',
            mt: 0.15,
            fontWeight: 600,
            color: plant.isArchived ? 'text.disabled' : stage.color,
            fontSize: 11.5,
            lineHeight: 1.2,
          }}
        >
          {subtitle}
        </Typography>
      </Box>
      {foliarPending && (
        <Box
          role="img"
          aria-label="Aplicar aditivo foliar"
          title="Aplicar aditivo foliar"
          sx={{ display: 'flex', alignItems: 'center', color: 'warning.main', flexShrink: 0 }}
        >
          <WarningAmberIcon sx={{ fontSize: 19 }} />
        </Box>
      )}
      {!plant.isArchived && (
        <Box
          sx={{
            px: 1,
            py: 0.4,
            borderRadius: 999,
            bgcolor: alpha(stage.color, 0.14),
            flexShrink: 0,
          }}
        >
          <Typography variant="caption" sx={{ fontWeight: 800, color: stage.color, fontSize: 11, whiteSpace: 'nowrap' }}>
            {formatStageDays(plant, stage)}
          </Typography>
        </Box>
      )}
      <ChevronRightIcon sx={{ fontSize: 20, color: 'text.disabled', flexShrink: 0, ml: -0.5 }} />
    </ButtonBase>
  );
};

/**
 * Tile del jardín. La foto de perfil ocupa el fondo y abajo se apilan, en este
 * orden: nombre, chip de etapa y días. Se usa igual en mobile y desktop.
 * Con `deferPhoto` la imagen recién se pide cuando el tile entra en pantalla:
 * el archivo puede tener cientos de plantas y no conviene descargarlas todas.
 */
export const PlantTile = ({ plant, onClick, color, foliarPending = false, keyboardFocused = false, deferPhoto = false, ...rest }) => {
  const theme = useTheme();
  const stage = getPlantStage(plant);
  const tint = color || stage.color;
  // En el tile grande conviene la foto completa: el thumbnail se ve borroso.
  const photo = plant.profilePhotoUrl || plant.profilePhotoThumbUrl;
  const tileRef = useRef(null);
  const [photoVisible, setPhotoVisible] = useState(!deferPhoto);

  useEffect(() => {
    if (!deferPhoto || photoVisible || !photo) return undefined;
    const el = tileRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setPhotoVisible(true);
      return undefined;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setPhotoVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: '320px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [deferPhoto, photo, photoVisible]);

  return (
    <ButtonBase
      ref={tileRef}
      onClick={onClick}
      {...rest}
      aria-label={`${plant.name}, ${stage.label}, ${formatStageDays(plant, stage)}${foliarPending ? ', aplicar aditivo foliar' : ''}`}
      sx={{
        width: '100%',
        aspectRatio: '1 / 1',
        position: 'relative',
        display: 'block',
        textAlign: 'center',
        borderRadius: 3,
        overflow: 'hidden',
        bgcolor: alpha(tint, 0.14),
        border: '1px solid',
        borderColor: alpha(tint, 0.32),
        color: '#fff',
        transition: 'transform 120ms ease, border-color 120ms ease',
        '&:active': { transform: 'scale(0.975)' },
        '@media (hover: hover)': {
          '&:hover': { borderColor: alpha(tint, 0.6) },
        },
        '&.Mui-focusVisible': { outline: `2px solid ${alpha(tint, 0.8)}`, outlineOffset: 2 },
        ...(keyboardFocused && {
          outline: `2px solid ${alpha(tint, 0.8)}`,
          outlineOffset: 2,
        }),
      }}
    >
      {photo && photoVisible ? (
        <Box
          component="img"
          src={photo}
          alt=""
          loading="lazy"
          decoding="async"
          sx={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }}
        />
      ) : (
        <Box
          aria-hidden
          sx={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: `radial-gradient(circle at 50% 42%, ${alpha(tint, 0.42)} 0%, ${alpha(tint, 0.1)} 55%, transparent 82%)`,
          }}
        >
          <CannabisIcon sx={{ fontSize: { xs: 52, md: 60 }, color: alpha(tint, 0.8) }} />
        </Box>
      )}

      {/* Legibilidad del texto sobre foto: el degradado arranca cerca del
          título y llega al color del ambiente apenas termina, para que el
          resto del pie quede sobre color pleno. */}
      <Box
        aria-hidden
        sx={{
          position: 'absolute',
          inset: 0,
          background: `linear-gradient(180deg, transparent 0%, transparent 48%, ${alpha(tint, 0.16)} 56%, ${alpha(tint, 0.56)} 64%, ${alpha(tint, 0.92)} 71%, ${alpha(tint, 0.97)} 76%, ${alpha(tint, 0.97)} 100%)`,
        }}
      />

      {foliarPending && (
        <Box
          role="img"
          aria-label="Aplicar aditivo foliar"
          title="Aplicar aditivo foliar"
          sx={{
            position: 'absolute',
            top: 8,
            right: 8,
            zIndex: 2,
            width: 30,
            height: 30,
            borderRadius: '50%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            bgcolor: 'warning.main',
            color: 'warning.contrastText',
            border: `1px solid ${alpha(theme.palette.warning.light, 0.65)}`,
            boxShadow: '0 2px 10px rgba(0,0,0,0.4)',
          }}
        >
          <WarningAmberIcon sx={{ fontSize: 19 }} />
        </Box>
      )}

      <Box sx={{ position: 'absolute', left: 8, right: 8, bottom: { xs: 10, md: 12 }, display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center' }}>
        <Typography
          component="h3"
          sx={{
            fontSize: { xs: 14.5, md: 16 },
            fontWeight: 800,
            lineHeight: 1.2,
            color: '#fff',
            textShadow: '0 1px 6px rgba(0,0,0,0.55)',
            display: '-webkit-box',
            WebkitLineClamp: 2,
            WebkitBoxOrient: 'vertical',
            overflow: 'hidden',
            wordBreak: 'break-word',
          }}
        >
          {plant.name}
        </Typography>
        <Box
          sx={{
            mt: 0.6,
            px: 1,
            py: 0.3,
            borderRadius: 999,
            maxWidth: '92%',
            background: `linear-gradient(180deg, ${alpha(stage.color, 0.98)} 0%, ${alpha(stage.color, 0.74)} 100%)`,
            border: `1px solid ${alpha(stage.color, 0.65)}`,
            boxShadow: '0 2px 10px rgba(0,0,0,0.35)',
          }}
        >
          <Typography sx={{ fontSize: { xs: 11, md: 12 }, fontWeight: 800, letterSpacing: 0.3, color: '#fff', lineHeight: 1.2, textShadow: '0 1px 2px rgba(0,0,0,0.35)' }} noWrap>
            {stage.label}
          </Typography>
        </Box>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 0.5, mt: 0.5 }}>
          <Typography sx={{ fontSize: { xs: 11, md: 12 }, fontWeight: 700, color: 'rgba(255,255,255,0.9)', lineHeight: 1.2 }}>
            {formatStageDays(plant, stage)}
          </Typography>
          {plant.quantity > 1 && (
            <Typography sx={{ fontSize: { xs: 11, md: 12 }, fontWeight: 700, color: 'rgba(255,255,255,0.65)', lineHeight: 1.2 }}>
              · ×{plant.quantity}
            </Typography>
          )}
        </Box>
      </Box>
    </ButtonBase>
  );
};

export const BubbleTooltip = ({ open, onClose, actions }) => {
  if (!open) return null;
  return (
    <Box sx={{ position: 'relative', zIndex: 10 }}>
      {/* Arrow */}
      <Box sx={{ mx: 'auto', width: 0, height: 0, borderLeft: '8px solid transparent', borderRight: '8px solid transparent', borderBottom: '8px solid', borderBottomColor: 'background.paper' }} />
      {/* Bubble */}
      <Box sx={{ display: 'flex', justifyContent: 'center', gap: 2, bgcolor: 'background.paper', borderRadius: 3, p: 2, mx: 2, boxShadow: '0 4px 20px rgba(0,0,0,0.4)', border: '1px solid', borderColor: 'divider' }}>
        {actions.map((action, i) => (
          <Box key={i} onClick={() => { action.onClick?.(); onClose(); }} sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 0.5, cursor: 'pointer', color: action.color || 'text.secondary', '&:active': { opacity: 0.7 } }}>
            <Box sx={{ width: 44, height: 44, borderRadius: '50%', bgcolor: 'action.hover', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20 }}>
              {action.icon}
            </Box>
            <Typography variant="caption" sx={{ fontSize: 10, fontWeight: 500 }}>{action.label}</Typography>
          </Box>
        ))}
      </Box>
    </Box>
  );
};

export const LogEntry = ({ type, value, time, color }) => {
  const labels = { ph: 'pH', ec: 'EC', ppm: 'PPM', water: 'Riego', note: 'Nota' };
  const units = { ph: '', ec: ' mS/cm', ppm: '', water: 'ml', note: '' };
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, py: 1, borderBottom: '1px solid', borderColor: 'divider', '&:last-child': { borderBottom: 'none' } }}>
      <Box sx={{ width: 12, height: 12, borderRadius: '50%', bgcolor: color, flexShrink: 0 }} />
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography variant="body2" sx={{ fontWeight: 600, lineHeight: 1.2 }}>
          {labels[type] || type} {value}{units[type] || ''}
        </Typography>
      </Box>
      <Typography variant="caption" color="text.disabled" sx={{ flexShrink: 0 }}>
        {time}
      </Typography>
    </Box>
  );
};
