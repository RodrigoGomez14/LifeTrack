import React from 'react';
import { Box } from '@mui/material';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';

/**
 * Imagen que se desvanece hacia la siguiente/anterior conservando el encuadre.
 *
 * Pensada para fotos tomadas desde el mismo plano: al no haber movimiento ni
 * salto de layout, el cruce se lee como la transformación de una foto en otra
 * en vez de un `pop`. La capa anterior se mantiene montada hasta terminar el
 * fade, así el cambio no deja un hueco mientras la foto nueva carga.
 */
export const CrossfadeImage = ({
  src,
  alt = '',
  thumbSrc,
  duration = 0.34,
  sx,
  imgSx,
}) => {
  const reduceMotion = useReducedMotion();
  const placeholderSrc = thumbSrc || src;

  if (reduceMotion) {
    return src ? (
      <Box sx={{ position: 'absolute', inset: 0, overflow: 'hidden', ...sx }}>
        <Box
          component="img"
          src={src}
          alt={alt}
          draggable={false}
          sx={{
            display: 'block',
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            ...imgSx,
          }}
        />
      </Box>
    ) : null;
  }

  return (
    <Box sx={{ position: 'absolute', inset: 0, overflow: 'hidden', ...sx }}>
      <AnimatePresence initial={false}>
        {src ? (
          <Box
            component={motion.div}
            key={src}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration, ease: 'easeInOut' }}
            sx={{
              position: 'absolute',
              inset: 0,
              willChange: 'opacity',
            }}
          >
            {/* Mientras la foto completa carga, el thumb difuminado sostiene
                el encuadre y evita un flash de fondo. */}
            <Box
              aria-hidden
              sx={{
                position: 'absolute',
                inset: 0,
                backgroundImage: `url("${placeholderSrc}")`,
                backgroundSize: 'cover',
                backgroundPosition: 'center',
                backgroundRepeat: 'no-repeat',
                filter: 'blur(10px)',
                transform: 'scale(1.04)',
              }}
            />
            <Box
              component="img"
              src={src}
              alt={alt}
              draggable={false}
              sx={{
                position: 'relative',
                display: 'block',
                width: '100%',
                height: '100%',
                objectFit: 'cover',
                ...imgSx,
              }}
            />
          </Box>
        ) : null}
      </AnimatePresence>
    </Box>
  );
};

export default CrossfadeImage;
