import React from 'react';
import { Box } from '@mui/material';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { useRouteSkipEnter } from './AnimatedCard';

const JUSTIFY = {
  left: 'flex-start',
  center: 'center',
  right: 'flex-end',
};

/**
 * Valor de texto que se cruza con la misma animación que el mes del weekstrip
 * de /planta: el valor nuevo entra desde abajo mientras el anterior sale hacia
 * arriba.
 *
 * Pensado para montos, conteos y fechas que cambian al navegar el período. El
 * texto queda en el flujo normal (oculto) para que el layout no salte mientras
 * se cruzan los valores.
 */
export const AnimatedValue = ({ value, align = 'left', duration = 0.18, sx }) => {
  const reduceMotion = useReducedMotion();
  // En un cambio de mes/tab/filtro (REPLACE) o al volver, el valor nuevo debe
  // aparecer de una: el único texto que anima en ese contexto es el mes/año de
  // `MonthNav`. En navegaciones normales los valores siguen cruzándose.
  const skipTransition = useRouteSkipEnter();
  const text = value == null ? '' : String(value);

  if (reduceMotion || skipTransition) {
    return (
      <Box component="span" sx={{ whiteSpace: 'nowrap', ...sx }}>
        {text}
      </Box>
    );
  }

  return (
    <Box
      component="span"
      sx={{ position: 'relative', display: 'inline-flex', alignItems: 'center', ...sx }}
    >
      {/* Espaciador invisible: fija el ancho/alto mientras se cruzan los valores. */}
      <Box component="span" aria-hidden sx={{ visibility: 'hidden', whiteSpace: 'nowrap' }}>
        {text}
      </Box>
      <AnimatePresence initial={false}>
        <motion.span
          key={text}
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration, ease: 'easeOut' }}
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: JUSTIFY[align] || JUSTIFY.left,
            whiteSpace: 'nowrap',
          }}
        >
          {text}
        </motion.span>
      </AnimatePresence>
    </Box>
  );
};

export default AnimatedValue;
