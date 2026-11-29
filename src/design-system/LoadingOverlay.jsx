import { Box, Typography, CircularProgress, alpha } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { motion, useReducedMotion } from 'framer-motion';

/**
 * Overlay full-screen para bloquear la interfaz mientras corre una acción
 * asíncrona (guardar, subir, etc.). Cubre todo el viewport, incluidos los
 * portales de MUI (pickers, menús, dialogs).
 *
 * Entra con un fade corto: no aparece de golpe sobre el wizard.
 */
const LoadingOverlay = ({ open, message, zIndex, sx }) => {
  const theme = useTheme();
  const reduceMotion = useReducedMotion();
  if (!open) return null;

  return (
    <Box
      component={motion.div}
      role="status"
      aria-live="polite"
      aria-busy="true"
      aria-label={message || 'Cargando'}
      initial={reduceMotion ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.16, ease: 'easeOut' }}
      sx={{
        position: 'fixed',
        inset: 0,
        bgcolor: alpha(theme.palette.background.default, 0.9),
        backdropFilter: 'blur(3px)',
        zIndex: zIndex ?? theme.zIndex.modal + 1,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 2,
        cursor: 'progress',
        touchAction: 'none',
        userSelect: 'none',
        ...sx,
      }}
    >
      <CircularProgress size={48} />
      {message && (
        <Typography variant="body2" sx={{ fontWeight: 600, color: 'text.secondary' }}>
          {message}
        </Typography>
      )}
    </Box>
  );
};

export default LoadingOverlay;
