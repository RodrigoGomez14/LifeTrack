import React, { useEffect, useRef } from 'react';
import { Box } from '@mui/material';
import { motion, useReducedMotion } from 'framer-motion';

/**
 * Contenedor de un paso de wizard: el paso nuevo entra desde la derecha al
 * avanzar y desde la izquierda al volver, con el fade corto de la app.
 *
 * No anima en el primer render (la apertura del wizard ya tiene su propia
 * transición). Reemplaza a un `Box` que deba conservar su layout: recibe las
 * mismas `sx`, así no agrega un wrapper extra.
 */
export const AnimatedStep = ({ step, distance = 14, duration = 0.2, sx, children }) => {
  const reduceMotion = useReducedMotion();
  const mountedRef = useRef(false);
  const previousStepRef = useRef(step);
  const directionRef = useRef(1);

  if (previousStepRef.current !== step) {
    directionRef.current = step > previousStepRef.current ? 1 : -1;
    previousStepRef.current = step;
  }

  useEffect(() => {
    mountedRef.current = true;
  }, []);

  const animateOnMount = !reduceMotion && mountedRef.current;

  return (
    <Box
      component={motion.div}
      key={step}
      initial={animateOnMount ? { opacity: 0, x: directionRef.current * distance } : false}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration, ease: 'easeOut' }}
      sx={sx}
    >
      {children}
    </Box>
  );
};

export default AnimatedStep;
