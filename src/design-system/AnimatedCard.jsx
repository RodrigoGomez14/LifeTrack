import React, {
  forwardRef,
  useMemo,
  createContext,
  useContext,
  useEffect,
  useRef,
} from 'react';
import { Box } from '@mui/material';
import { motion } from 'framer-motion';

const SkipEnterCtx = createContext(false);
// Señal de navegación (AppRoutes), separada del skip local de un contenedor
// (por ejemplo, el `skipEnter` fijo de un panel o del WizardShell).
const RouteSkipEnterCtx = createContext(false);

/**
 * Desactiva las animaciones de entrada de todos los `AnimatedGroup`/`AnimatedItem`
 * descendientes. Se usa cuando el contenedor ya tiene su propia transición de
 * entrada (por ejemplo, el swipe-up del `WizardShell` en mobile) para que las
 * animaciones individuales no se sumen y la apertura no se sienta lenta.
 *
 * `value` permite activarlo/desactivarlo dinámicamente: `AppRoutes` lo usa para
 * saltear la entrada al volver atrás, donde la pantalla ya se vio y animarla de
 * nuevo se siente como un refresh.
 */
export const SkipEnterProvider = ({ children, value = true }) => (
  <SkipEnterCtx.Provider value={Boolean(value)}>{children}</SkipEnterCtx.Provider>
);

export const RouteSkipEnterProvider = ({ children, value = false }) => (
  <RouteSkipEnterCtx.Provider value={Boolean(value)}>{children}</RouteSkipEnterCtx.Provider>
);

export const useSkipEnter = () => useContext(SkipEnterCtx);

export const useRouteSkipEnter = () => useContext(RouteSkipEnterCtx);

/**
 * Igual que `useSkipEnter`, pero solo devuelve `true` mientras el componente
 * se está montando. Sirve para animaciones que tienen su propio "primer
 * render" (charts, títulos, filas): se saltea la entrada al volver atrás, pero
 * las actualizaciones posteriores dentro de la misma pantalla vuelven a
 * animarse normalmente.
 */
export const useSkipEnterOnMount = () => {
  const skipEnter = useContext(SkipEnterCtx);
  const mounted = useRef(false);

  useEffect(() => {
    mounted.current = true;
  }, []);

  return skipEnter && !mounted.current;
};

export const AnimatedGroup = forwardRef(({
  children,
  staggerDelay = 0.05,
  delay = 0.05,
  skipEnter = false,
  sx,
  ...props
}, ref) => {
  const parentSkip = useContext(SkipEnterCtx);
  const effectiveSkip = skipEnter || parentSkip;

  const variants = useMemo(() => {
    if (effectiveSkip) {
      return { hidden: { opacity: 1 }, show: { opacity: 1 } };
    }
    return {
      hidden: { opacity: 0 },
      show: {
        opacity: 1,
        transition: { staggerChildren: staggerDelay, delayChildren: delay },
      },
    };
  }, [effectiveSkip, staggerDelay, delay]);

  const content = (
    <Box
      ref={ref}
      component={motion.div}
      variants={variants}
      initial="hidden"
      animate="show"
      sx={sx}
      {...props}
    >
      {children}
    </Box>
  );

  if (skipEnter) {
    return <SkipEnterCtx.Provider value={true}>{content}</SkipEnterCtx.Provider>;
  }
  return content;
});

AnimatedGroup.displayName = 'AnimatedGroup';

export const AnimatedItem = forwardRef(({ children, sx, offsetY = 20, duration = 0.3, ...props }, ref) => {
  const skipEnter = useContext(SkipEnterCtx);

  const variants = skipEnter
    ? { hidden: { opacity: 1, y: 0 }, show: { opacity: 1, y: 0 } }
    : {
        hidden: { opacity: 0, y: offsetY },
        show: { opacity: 1, y: 0, transition: { duration, ease: 'easeOut' } },
      };

  return (
    <Box
      ref={ref}
      component={motion.div}
      variants={variants}
      sx={sx}
      {...props}
    >
      {children}
    </Box>
  );
});

AnimatedItem.displayName = 'AnimatedItem';
