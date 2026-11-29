import React from 'react';
import { Box, Typography } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { motion, useReducedMotion } from 'framer-motion';
import { BrandAurora } from './BrandAurora';
import { BrandMark, BrandWordmark } from './BrandMark';

// Posiciones fijas: no dependen de Math.random para que el render sea estable.
const SPARKLES = [
  { top: '15%', left: '14%', size: 3, duration: 5.2, delay: 0 },
  { top: '24%', left: '83%', size: 2, duration: 6.1, delay: 1.2 },
  { top: '70%', left: '9%', size: 2, duration: 4.7, delay: 0.6 },
  { top: '79%', left: '89%', size: 3, duration: 5.5, delay: 1.8 },
  { top: '11%', left: '58%', size: 2, duration: 6.4, delay: 2.4 },
  { top: '87%', left: '43%', size: 2, duration: 4.9, delay: 0.9 },
  { top: '47%', left: '94%', size: 2, duration: 5.9, delay: 2 },
];

const Sparkles = ({ reduceMotion }) => (
  <Box aria-hidden sx={{ position: 'absolute', inset: 0, pointerEvents: 'none', overflow: 'hidden' }}>
    {SPARKLES.map((sparkle, index) => (
      <Box
        key={index}
        component={motion.span}
        animate={reduceMotion ? undefined : {
          opacity: [0, 0.65, 0],
          y: [0, -10, 0],
          scale: [0.8, 1.15, 0.8],
        }}
        transition={reduceMotion ? undefined : {
          duration: sparkle.duration,
          repeat: Infinity,
          delay: sparkle.delay,
          ease: 'easeInOut',
        }}
        sx={{
          position: 'absolute',
          top: sparkle.top,
          left: sparkle.left,
          width: sparkle.size,
          height: sparkle.size,
          borderRadius: '50%',
          bgcolor: '#b2f5ea',
          boxShadow: '0 0 12px rgba(125, 227, 211, 0.9)',
        }}
      />
    ))}
  </Box>
);

const BrandTagline = ({ reduceMotion }) => (
  <Box
    component={motion.div}
    initial={reduceMotion ? false : { opacity: 0, y: 6 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ delay: 0.8, duration: 0.4, ease: 'easeOut' }}
    sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}
  >
    <Box sx={{ width: 22, height: '1px', bgcolor: 'rgba(255, 255, 255, 0.2)' }} />
    <Typography
      sx={{
        fontSize: '0.68rem',
        fontWeight: 600,
        letterSpacing: 3.2,
        textTransform: 'uppercase',
        color: 'rgba(255, 255, 255, 0.62)',
        whiteSpace: 'nowrap',
      }}
    >
      Tu vida, en orden
    </Typography>
    <Box sx={{ width: 22, height: '1px', bgcolor: 'rgba(255, 255, 255, 0.2)' }} />
  </Box>
);

const LoadingLine = ({ width = 200, reduceMotion }) => (
  <Box
    sx={{
      width,
      maxWidth: '70vw',
      height: 3,
      borderRadius: 999,
      bgcolor: 'rgba(255, 255, 255, 0.08)',
      overflow: 'hidden',
      position: 'relative',
    }}
  >
    <Box
      component={motion.div}
      animate={reduceMotion ? undefined : { x: ['-140%', '340%'] }}
      transition={reduceMotion ? undefined : { duration: 1.7, repeat: Infinity, ease: 'easeInOut' }}
      sx={{
        width: reduceMotion ? '100%' : '45%',
        height: '100%',
        borderRadius: 999,
        background: reduceMotion
          ? 'linear-gradient(90deg, rgba(77, 208, 225, 0.15) 0%, #4dd0e1 35%, #ffffff 50%, #4dd0e1 65%, rgba(77, 208, 225, 0.15) 100%)'
          : 'linear-gradient(90deg, transparent 0%, #4dd0e1 35%, #ffffff 50%, #4dd0e1 65%, transparent 100%)',
        boxShadow: '0 0 14px rgba(77, 208, 225, 0.55)',
      }}
    />
  </Box>
);

const StatusMessage = ({ message, reduceMotion }) => {
  const clean = (message || '').replace(/[.…\s]+$/, '');
  if (!clean) return null;

  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.6 }}>
      <Typography
        sx={{
          fontSize: '0.72rem',
          fontWeight: 500,
          letterSpacing: 0.6,
          color: 'rgba(255, 255, 255, 0.58)',
        }}
      >
        {clean}
      </Typography>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: '3px', mb: '1px' }}>
        {[0, 1, 2].map((index) => (
          <Box
            key={index}
            component={motion.span}
            animate={reduceMotion ? undefined : { opacity: [0.2, 1, 0.2], y: [0, -1, 0] }}
            transition={reduceMotion ? undefined : { duration: 1.1, repeat: Infinity, delay: index * 0.16, ease: 'easeInOut' }}
            sx={{
              width: 3,
              height: 3,
              borderRadius: '50%',
              bgcolor: 'secondary.light',
            }}
          />
        ))}
      </Box>
    </Box>
  );
};

/**
 * Pantalla de carga con identidad de la app.
 *
 * - `fullscreen`: splash de marca que cubre el viewport (gate de auth).
 * - Inline: versión compacta para páginas ya montadas (ej. Home cargando data).
 */
export const BrandLoader = ({ fullscreen = false, message, minHeight = '70vh' }) => {
  const theme = useTheme();
  const reduceMotion = useReducedMotion();
  const resolvedMessage = message || (fullscreen ? 'Preparando tu espacio' : '');

  return (
    <Box
      component={motion.div}
      role="status"
      aria-live="polite"
      aria-label={resolvedMessage || 'Cargando'}
      exit={fullscreen && !reduceMotion ? { opacity: 0, transition: { duration: 0.45, ease: 'easeOut' } } : undefined}
      sx={{
        ...(fullscreen
          ? {
              position: 'fixed',
              inset: 0,
              zIndex: theme.zIndex.modal + 2,
              color: '#fff',
              // iOS toma este color para la franja de la status bar. Debe
              // coincidir con el tope del aurora para que no se vea una banda.
              background: '#0b1a2c',
            }
          : {
              position: 'relative',
              minHeight,
              pb: { xs: 6, sm: 8 },
            }),
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        px: 3,
        overflow: 'hidden',
      }}
    >
      {fullscreen && <BrandAurora />}
      {fullscreen && <Sparkles reduceMotion={reduceMotion} />}

      <Box
        sx={{
          position: 'relative',
          zIndex: 2,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          textAlign: 'center',
        }}
      >
        <BrandMark size={fullscreen ? 126 : 76} />

        <Box sx={{ mt: fullscreen ? 3.5 : 2.5 }}>
          <BrandWordmark fontSize={fullscreen ? { xs: '2.6rem', sm: '3.4rem', md: '3.7rem' } : '1.6rem'} />
        </Box>

        {fullscreen && (
          <Box sx={{ mt: 1.5 }}>
            <BrandTagline reduceMotion={reduceMotion} />
          </Box>
        )}

        {(fullscreen || resolvedMessage) && (
          <Box
            component={motion.div}
            initial={reduceMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 1, duration: 0.4, ease: 'easeOut' }}
            sx={{
              mt: fullscreen ? 5 : 3,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 1.5,
            }}
          >
            <LoadingLine width={fullscreen ? 200 : 150} reduceMotion={reduceMotion} />
            <StatusMessage message={resolvedMessage} reduceMotion={reduceMotion} />
          </Box>
        )}
      </Box>
    </Box>
  );
};

export default BrandLoader;
