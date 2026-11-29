import React from 'react';
import { Box, Typography, Card, Avatar, Stack, Divider, alpha } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import WaterDropIcon from '@mui/icons-material/WaterDrop';
import BugReportIcon from '@mui/icons-material/BugReport';
import SpaIcon from '@mui/icons-material/Spa';
import ContentCutIcon from '@mui/icons-material/ContentCut';
import SwapHorizIcon from '@mui/icons-material/SwapHoriz';
import PhotoCameraOutlinedIcon from '@mui/icons-material/PhotoCameraOutlined';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import MonitorWeightIcon from '@mui/icons-material/MonitorWeight';

const ICONS = {
  irrigation: <WaterDropIcon sx={{ fontSize: 18 }} />,
  pruning: <ContentCutIcon sx={{ fontSize: 18 }} />,
  insecticide: <BugReportIcon sx={{ fontSize: 18 }} />,
  additive: <SpaIcon sx={{ fontSize: 18 }} />,
  transplant: <SwapHorizIcon sx={{ fontSize: 18 }} />,
  image: <PhotoCameraOutlinedIcon sx={{ fontSize: 18 }} />,
  weighIn: <MonitorWeightIcon sx={{ fontSize: 18 }} />,
  default: <ArrowForwardIcon sx={{ fontSize: 18 }} />,
};

// Chip secundario de dosis, igual al que usa la receta de Riego.
const doseChipSx = {
  display: 'inline-flex',
  alignItems: 'baseline',
  px: 1,
  py: 0.3,
  borderRadius: 999,
  bgcolor: alpha('#4CAF50', 0.14),
  color: '#81c784',
  fontSize: '0.68rem',
  fontWeight: 700,
  lineHeight: 1.35,
  whiteSpace: 'nowrap',
};

const formatQty = (value) => {
  const n = Math.round((Number(value) || 0) * 100) / 100;
  return String(n).replace('.', ',');
};

const formatDose = (value) => String(value || '').replace(/Ml\/L/gi, 'ml/L');

// Etiqueta visible para el campo `solutionAction` de las soluciones.
const SOLUTION_ACTION_LABELS = {
  relleno: 'Relleno',
  'cambio de solucion': 'Cambio de solución',
};

// Badge de contexto junto al título (estado de la solución, tipo de poda,
// tratamiento del insecticida, etc.). Todos los eventos usan el mismo formato.
const ActivityBadge = ({ label, color = '#4CAF50' }) => (
  <Box
    sx={{
      height: 20,
      px: 1,
      borderRadius: 999,
      display: 'inline-flex',
      alignItems: 'center',
      bgcolor: alpha(color, 0.16),
      color,
      border: '1px solid',
      borderColor: alpha(color, 0.4),
      fontSize: '0.62rem',
      fontWeight: 800,
      letterSpacing: 0.4,
      textTransform: 'uppercase',
      whiteSpace: 'nowrap',
    }}
  >
    {label}
  </Box>
);

const getEventBadges = (event) => {
  const d = event.data || {};
  if (event.type === 'irrigation' && d.type === 'solution') {
    const label = SOLUTION_ACTION_LABELS[d.solutionAction];
    return label ? [{ label, color: '#4CAF50' }] : [];
  }
  if (event.type === 'pruning') {
    return d.type ? [{ label: d.type, color: event.color }] : [];
  }
  if (event.type === 'insecticide') {
    const label = [d.treatmentType, d.appMethod].filter(Boolean).join(' · ');
    return label ? [{ label, color: event.color }] : [];
  }
  if (event.type === 'additive') {
    return [{ label: 'Foliar', color: event.color }];
  }
  return [];
};

// Fila principal de un producto/acción: nombre fuerte + valor + chip de dosis.
const ActivityItemRow = ({ name, value, chip, sx }) => (
  <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 0.75, flexWrap: 'wrap', lineHeight: 1.35, ...sx }}>
    <Typography variant="body1" sx={{ fontWeight: 700, color: 'text.primary', lineHeight: 1.3 }}>
      {name}
    </Typography>
    {value != null && value !== '' && (
      <Typography variant="body1" sx={{ fontWeight: 800, color: '#4dd0e1', lineHeight: 1.3 }}>
        {value}
      </Typography>
    )}
    {chip && <Box sx={doseChipSx}>{chip}</Box>}
  </Box>
);

const buildSubtitle = (event) => {
  const d = event.data;
  if (event.type === 'irrigation') {
    const parts = [];
    if (d.quantity != null && d.quantity > 0) parts.push(`${d.quantity}ml`);
    if (d.ph != null) parts.push(`pH ${d.ph}`);
    if (d.ec != null) parts.push(`EC ${d.ec}`);
    if (d.ppm != null) parts.push(`PPM ${d.ppm}`);
    return parts.join(' · ');
  }
  if (event.type === 'image') return d.description || '';
  if (event.type === 'weighIn') {
    const weight = d.peso ?? d.pesoHumedo;
    return weight != null ? `${weight} g` : '';
  }
  if (event.type === 'stageChange') return d.stage ? `Inicio de ${d.stage}` : '';
  return '';
};

const ActivityDetails = ({ event }) => {
  const d = event.data || {};
  const subtitle = buildSubtitle(event);
  const isIrrigation = event.type === 'irrigation';
  const isInsecticide = event.type === 'insecticide';
  const isAdditive = event.type === 'additive';

  return (
    <>
      {subtitle && (
        <Typography
          variant="body2"
          color="text.secondary"
          sx={{ display: 'block', mt: 0.25, lineHeight: 1.35 }}
        >
          {subtitle}
        </Typography>
      )}

      {isIrrigation && d.aditives?.length > 0 && (
        <Box sx={{ mt: 0.75, display: 'flex', flexDirection: 'column', gap: 0.4 }}>
          {d.aditives.map((ad, ai) => (
            <ActivityItemRow key={ai} name={ad.name} chip={ad.dosis || null} />
          ))}
        </Box>
      )}

      {isIrrigation && d.nutrients?.length > 0 && (
        <Box sx={{ mt: 0.75, display: 'flex', flexDirection: 'column', gap: 0.4 }}>
          {d.nutrients.map((n, ni) => {
            const edited = n.edited && n.dosePercent != null && n.dosePercent !== 100;
            return (
              <Box key={ni} sx={{ display: 'flex', alignItems: 'baseline', gap: 0.75, flexWrap: 'wrap', lineHeight: 1.35 }}>
                <Typography variant="body1" sx={{ fontWeight: 700, color: 'text.primary', lineHeight: 1.3 }}>
                  {n.name}
                </Typography>
                <Typography variant="body1" sx={{ fontWeight: 800, color: '#4dd0e1', lineHeight: 1.3 }}>
                  {formatQty(n.quantity)} ml
                </Typography>
                {(edited || n.appliedDose != null) && (
                  <Box
                    sx={{
                      display: 'inline-flex',
                      alignItems: 'baseline',
                      gap: 0.4,
                      px: 1,
                      py: 0.3,
                      borderRadius: 999,
                      bgcolor: alpha('#4CAF50', 0.14),
                      color: '#81c784',
                      fontSize: '0.68rem',
                      fontWeight: 600,
                      lineHeight: 1.35,
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {edited ? (
                      <>
                        <Box component="span" sx={{ color: alpha('#81c784', 0.55), textDecoration: 'line-through' }}>
                          {formatQty(n.originalDose)} ml/L
                        </Box>
                        <Box component="span" sx={{ color: alpha('#81c784', 0.7) }}>→</Box>
                        <Box component="span" sx={{ fontWeight: 700, color: 'text.primary' }}>
                          {formatQty(n.appliedDose)} ml/L
                        </Box>
                        <Box component="span" sx={{ fontWeight: 800 }}>
                          ({n.dosePercent}%)
                        </Box>
                      </>
                    ) : (
                      <span>{formatQty(n.appliedDose)} ml/L</span>
                    )}
                  </Box>
                )}
              </Box>
            );
          })}
        </Box>
      )}

      {isInsecticide && d.insecticides?.length > 0 && (
        <Box sx={{ mt: 0.75, display: 'flex', flexDirection: 'column', gap: 0.4 }}>
          {d.insecticides.map((ins, ii) => (
            <ActivityItemRow key={ii} name={ins.name} chip={formatDose(ins.dosis) || null} />
          ))}
        </Box>
      )}

      {isAdditive && d.aditives?.length > 0 && (
        <Box sx={{ mt: 0.75, display: 'flex', flexDirection: 'column', gap: 0.4 }}>
          {d.aditives.map((ad, ai) => (
            <ActivityItemRow
              key={ai}
              name={ad.name}
              chip={ad.mlPerL != null ? `${formatQty(ad.mlPerL)} ml/L` : null}
            />
          ))}
        </Box>
      )}

      {event.type === 'transplant' && (
        <ActivityItemRow
          sx={{ mt: 0.75 }}
          name="Maceta"
          value={`${d.previousPot || '?'} L → ${d.newPot || '?'} L`}
        />
      )}

      {d.notes && (
        <Typography
          variant="caption"
          color="text.secondary"
          sx={{ display: 'block', mt: 0.75, fontStyle: 'italic', lineHeight: 1.35 }}
        >
          {d.notes}
        </Typography>
      )}
    </>
  );
};

/**
 * Actividades del día.
 * - `card` (default): lista con borde, usada en mobile.
 * - `timeline`: timeline vertical con iconos y línea, usada en el detalle desktop.
 */
const PlantDayActivityCard = ({ activities, variant = 'card' }) => {
  const theme = useTheme();
  if (!activities || activities.length === 0) return null;

  if (variant === 'timeline') {
    return (
      <Box>
        {activities.map((event, idx) => {
          const last = idx === activities.length - 1;
          const badges = getEventBadges(event);
          return (
            <Box key={idx} sx={{ display: 'flex', gap: 1.75 }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', flexShrink: 0 }}>
                <Avatar
                  sx={{
                    width: 36,
                    height: 36,
                    borderRadius: 2,
                    bgcolor: alpha(event.color, 0.14),
                    color: event.color,
                  }}
                >
                  {ICONS[event.type] || ICONS.default}
                </Avatar>
                {!last && (
                  <Box sx={{ width: 2, flex: 1, my: 0.75, borderRadius: 1, bgcolor: 'divider' }} />
                )}
              </Box>

              <Box sx={{ flex: 1, minWidth: 0, pb: last ? 0 : 2.5 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, minHeight: 36 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, minWidth: 0, flexWrap: 'wrap' }}>
                    <Typography variant="subtitle1" sx={{ fontWeight: 700, lineHeight: 1.2 }}>
                      {event.label}
                    </Typography>
                    {badges.map((badge, bi) => (
                      <ActivityBadge key={bi} {...badge} />
                    ))}
                  </Box>
                  {event.data?.time && (
                    <Typography variant="caption" color="text.disabled" sx={{ whiteSpace: 'nowrap' }}>
                      {event.data.time}
                    </Typography>
                  )}
                </Box>
                <ActivityDetails event={event} />
              </Box>
            </Box>
          );
        })}
      </Box>
    );
  }

  return (
    <Card elevation={0} sx={{ borderRadius: 2, border: `1px solid ${theme.palette.divider}`, overflow: 'hidden' }}>
      <Stack divider={<Divider />}>
        {activities.map((event, idx) => {
          const badges = getEventBadges(event);
          return (
            <Box key={idx} sx={{ p: 1.5, display: 'flex', gap: 1.5, alignItems: 'flex-start' }}>
              <Avatar
                sx={{
                  width: 36,
                  height: 36,
                  borderRadius: 1.5,
                  bgcolor: alpha(event.color, 0.15),
                  color: event.color,
                  flexShrink: 0,
                }}
              >
                {ICONS[event.type] || ICONS.default}
              </Avatar>
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, minHeight: 36 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, minWidth: 0, flexWrap: 'wrap' }}>
                    <Typography variant="body2" sx={{ fontWeight: 600, lineHeight: 1.2 }}>
                      {event.label}
                    </Typography>
                    {badges.map((badge, bi) => (
                      <ActivityBadge key={bi} {...badge} />
                    ))}
                  </Box>
                  {event.data?.time && (
                    <Typography variant="caption" color="text.disabled" sx={{ whiteSpace: 'nowrap' }}>
                      {event.data.time}
                    </Typography>
                  )}
                </Box>
                <ActivityDetails event={event} />
              </Box>
            </Box>
          );
        })}
      </Stack>
    </Card>
  );
};

export default PlantDayActivityCard;
