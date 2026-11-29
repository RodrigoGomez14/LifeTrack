import React from 'react';
import { Box } from '@mui/material';
import { motion, useReducedMotion } from 'framer-motion';

const AURORA_BLOBS = [
  {
    width: '75vmax',
    height: '75vmax',
    top: '-32vmax',
    left: '-22vmax',
    color: 'rgba(63, 81, 181, 0.62)',
    duration: 24,
    drift: { x: [0, 70, -30, 0], y: [0, 45, 15, 0], scale: [1, 1.12, 0.97, 1] },
  },
  {
    width: '62vmax',
    height: '62vmax',
    bottom: '-28vmax',
    right: '-18vmax',
    color: 'rgba(38, 166, 154, 0.46)',
    duration: 28,
    drift: { x: [0, -60, 25, 0], y: [0, -40, -10, 0], scale: [1, 0.94, 1.08, 1] },
  },
  {
    width: '44vmax',
    height: '44vmax',
    top: '40%',
    left: '56%',
    color: 'rgba(129, 199, 132, 0.16)',
    duration: 22,
    drift: { x: [0, -30, 40, 0], y: [0, 25, -20, 0], scale: [1, 1.1, 0.95, 1] },
  },
];

/**
 * Fondo de marca: aurora animada, grilla de puntos y viñeta.
 * Es la misma atmósfera del splash, reutilizada en auth para que la app se
 * sienta continua desde el primer segundo.
 */
export const BrandAurora = ({ sx }) => {
  const reduceMotion = useReducedMotion();

  return (
    <Box
      aria-hidden
      sx={{
        position: 'absolute',
        inset: 0,
        overflow: 'hidden',
        pointerEvents: 'none',
        ...sx,
      }}
    >
      <Box
        sx={{
          position: 'absolute',
          inset: 0,
          background: `
            radial-gradient(90% 60% at 50% 0%, rgba(63, 81, 181, 0.28), transparent 62%),
            radial-gradient(80% 55% at 82% 100%, rgba(38, 166, 154, 0.16), transparent 65%),
            linear-gradient(180deg, #0b1a2c 0%, #07111d 52%, #040a12 100%)
          `,
        }}
      />

      {AURORA_BLOBS.map((blob, index) => (
        <Box
          key={index}
          component={motion.div}
          animate={reduceMotion ? undefined : blob.drift}
          transition={reduceMotion ? undefined : {
            duration: blob.duration,
            repeat: Infinity,
            ease: 'easeInOut',
          }}
          sx={{
            position: 'absolute',
            width: blob.width,
            height: blob.height,
            top: blob.top,
            bottom: blob.bottom,
            left: blob.left,
            right: blob.right,
            borderRadius: '50%',
            background: `radial-gradient(circle, ${blob.color} 0%, transparent 68%)`,
            willChange: 'transform',
          }}
        />
      ))}

      {/* Grilla de puntos que se desvanece hacia los bordes */}
      <Box
        sx={{
          position: 'absolute',
          inset: 0,
          backgroundImage: 'radial-gradient(rgba(255, 255, 255, 0.07) 1px, transparent 1px)',
          backgroundSize: '22px 22px',
          maskImage: 'radial-gradient(circle at 50% 42%, #000 0%, transparent 72%)',
          WebkitMaskImage: 'radial-gradient(circle at 50% 42%, #000 0%, transparent 72%)',
          opacity: 0.7,
        }}
      />

      {/* Spotlight central */}
      <Box
        sx={{
          position: 'absolute',
          top: '38%',
          left: '50%',
          width: '90vmin',
          height: '90vmin',
          marginLeft: '-45vmin',
          marginTop: '-45vmin',
          borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(77, 208, 225, 0.13) 0%, rgba(63, 81, 181, 0.08) 38%, transparent 68%)',
          pointerEvents: 'none',
        }}
      />

      {/* Fundido superior: la franja de la status bar la pinta el sistema y no
          puede mostrar el aurora. Arrancamos con el mismo color base para que
          la unión con el splash sea imperceptible. */}
      <Box
        sx={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          height: '12%',
          background: 'linear-gradient(180deg, #0b1a2c 0%, rgba(11, 26, 44, 0) 100%)',
          pointerEvents: 'none',
        }}
      />

      {/* Viñeta para enfocar el centro */}
      <Box
        sx={{
          position: 'absolute',
          inset: 0,
          background: 'radial-gradient(115% 95% at 50% 48%, transparent 42%, rgba(0, 0, 0, 0.55) 100%)',
        }}
      />
    </Box>
  );
};

export default BrandAurora;
