import React, { useMemo } from 'react';
import {
  Box, Paper, Typography, CircularProgress, LinearProgress,
  Button, IconButton, alpha,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded';
import ErrorOutlineRoundedIcon from '@mui/icons-material/ErrorOutlineRounded';
import CloseIcon from '@mui/icons-material/Close';
import {
  usePhotoUploadQueue,
  retryFailedUploads,
  dismissFailedUploads,
} from '../../services/photoUploadQueue';
import { BOTTOM_NAV_SPACE } from '../../design-system/layoutTokens';

/**
 * Estado de la cola de fotos. `inline` se usa dentro del wizard (ocupa lugar
 * debajo del progreso); sin `inline` flota sobre la página, por encima del
 * BottomNav y por debajo de los modales.
 */
const PhotoUploadStatus = ({ inline = false, color = '#FF9800' }) => {
  const theme = useTheme();
  const batches = usePhotoUploadQueue((state) => state.batches);

  const { active, failed, done } = useMemo(() => ({
    active: batches.filter((batch) => batch.status === 'queued' || batch.status === 'uploading'),
    failed: batches.filter((batch) => batch.status === 'error'),
    done: batches.filter((batch) => batch.status === 'done'),
  }), [batches]);

  if (active.length === 0 && failed.length === 0 && done.length === 0) return null;

  const activeTotal = active.reduce((sum, batch) => sum + batch.shots.length, 0);
  const activeDone = active.reduce((sum, batch) => sum + batch.completed, 0);
  const failedTotal = failed.reduce(
    (sum, batch) => sum + batch.shots.filter((shot) => shot.status !== 'done').length,
    0
  );
  const doneTotal = done.reduce((sum, batch) => sum + batch.shots.length, 0);

  let content;
  if (active.length > 0) {
    const percent = activeTotal ? Math.round((activeDone / activeTotal) * 100) : 0;
    content = (
      <>
        <CircularProgress size={20} thickness={5} sx={{ color }} />
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography variant="caption" sx={{ display: 'block', fontWeight: 700 }}>
            Subiendo fotos
          </Typography>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
            {activeDone} de {activeTotal} · podés seguir con la próxima planta
          </Typography>
          <LinearProgress
            variant="determinate"
            value={percent}
            sx={{
              mt: 0.75,
              height: 4,
              borderRadius: 2,
              bgcolor: alpha(color, 0.16),
              '& .MuiLinearProgress-bar': { bgcolor: color },
            }}
          />
        </Box>
      </>
    );
  } else if (failed.length > 0) {
    content = (
      <>
        <ErrorOutlineRoundedIcon sx={{ color: 'error.main' }} />
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography variant="caption" sx={{ display: 'block', fontWeight: 700 }}>
            Fotos pendientes
          </Typography>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
            No se pudieron subir {failedTotal} foto{failedTotal !== 1 ? 's' : ''}
          </Typography>
        </Box>
        <Button
          size="small"
          onClick={retryFailedUploads}
          sx={{ textTransform: 'none', fontWeight: 700, minWidth: 0 }}
        >
          Reintentar
        </Button>
        <IconButton size="small" aria-label="Descartar fotos pendientes" onClick={dismissFailedUploads}>
          <CloseIcon sx={{ fontSize: 18 }} />
        </IconButton>
      </>
    );
  } else {
    content = (
      <>
        <CheckCircleRoundedIcon sx={{ color: 'success.main' }} />
        <Typography variant="caption" sx={{ flex: 1, fontWeight: 700 }}>
          {doneTotal} foto{doneTotal !== 1 ? 's' : ''} subida{doneTotal !== 1 ? 's' : ''}
        </Typography>
      </>
    );
  }

  const paper = (
    <Paper
      elevation={inline ? 0 : 8}
      role="status"
      aria-live="polite"
      sx={{
        display: 'flex',
        alignItems: 'center',
        gap: 1.5,
        px: 2,
        py: 1.25,
        borderRadius: 2,
        width: inline ? '100%' : 'auto',
        maxWidth: inline ? '100%' : 440,
        bgcolor: inline ? alpha(color, 0.08) : 'background.paper',
        border: `1px solid ${inline ? alpha(color, 0.28) : theme.palette.divider}`,
        boxShadow: inline ? 'none' : undefined,
        pointerEvents: 'auto',
      }}
    >
      {content}
    </Paper>
  );

  if (inline) {
    return <Box sx={{ px: 3, pt: 1.5 }}>{paper}</Box>;
  }

  return (
    <Box
      sx={{
        position: 'fixed',
        left: 0,
        right: 0,
        bottom: { xs: `calc(${BOTTOM_NAV_SPACE} + 12px)`, md: 24 },
        display: 'flex',
        justifyContent: 'center',
        px: 2,
        zIndex: theme.zIndex.appBar + 1,
        pointerEvents: 'none',
      }}
    >
      {paper}
    </Box>
  );
};

export default PhotoUploadStatus;
