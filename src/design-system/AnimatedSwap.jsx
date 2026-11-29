import React, { useEffect, useRef } from 'react';
import { Box } from '@mui/material';
import { motion, useReducedMotion } from 'framer-motion';

/**
 * Bloque cuyo contenido se renueva con la animación de datos de la app
 * (fade + 4px, 0.18s) cada vez que cambia `value`.
 *
 * No anima en el primer render: la entrada de la página ya la cubre
 * `AnimatedGroup`/`AnimatedItem` y no queremos duplicarla.
 *
 * A diferencia de `AnimatePresence`, el contenido anterior se desmonta al
 * instante: la navegación se siente inmediata y el bloque nuevo aparece suave,
 * sin superponer dos versiones del mismo panel.
 */
export const AnimatedSwap = ({ value, offsetY = 4, duration = 0.18, sx, children }) => {
  const reduceMotion = useReducedMotion();
  const mountedRef = useRef(false);

  useEffect(() => {
    mountedRef.current = true;
  }, []);

  const animateOnMount = !reduceMotion && mountedRef.current;

  return (
    <Box
      component={motion.div}
      key={value}
      initial={animateOnMount ? { opacity: 0, y: offsetY } : false}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration, ease: 'easeOut' }}
      sx={sx}
    >
      {children}
    </Box>
  );
};

export default AnimatedSwap;
