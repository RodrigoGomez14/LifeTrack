import React, { useLayoutEffect, useRef, useState } from 'react';
import { Box, ButtonBase, Typography, alpha } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import AddIcon from '@mui/icons-material/Add';
import { useCurrentRoute } from '../../navigation/useCurrentRoute';
import { MOBILE_TABS } from '../../navigation/modules';
import { preloadPath } from '../../navigation/preload';
import { BOTTOM_NAV_HEIGHT, SAFE_AREA_BOTTOM } from '../../design-system/layoutTokens';

/**
 * Barra de navegación inferior (solo mobile). El botón central "+" abre el
 * wizard de nuevo movimiento directamente en modo Gasto (se puede cambiar a
 * Ingreso desde el toggle del paso 1).
 */
const BottomNav = ({ onQuickAdd }) => {
  const theme = useTheme();
  const { route } = useCurrentRoute();
  const activeModule = route?.module;
  const navRef = useRef(null);
  const [navWidth, setNavWidth] = useState(0);

  // El borde se dibuja en coordenadas reales (px), así la curva no se deforma.
  // Layout effect para medir antes del primer paint: si espera a un effect
  // normal, al remontar la barra en cada navegación se ve el fondo recto y
  // después aparece la muesca (un flash en el chrome de la app).
  useLayoutEffect(() => {
    const el = navRef.current;
    if (!el) return undefined;
    const update = () => setNavWidth(el.getBoundingClientRect().width);
    update();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const borderColor = alpha(theme.palette.text.primary, 0.18);
  const notchRadius = 35;
  const centerX = navWidth / 2;

  const renderTab = ({ path, label, Icon, modules }) => {
    const active = modules.includes(activeModule);
    return (
      <ButtonBase
        key={path}
        component={Link}
        to={path}
        onMouseEnter={() => preloadPath(path)}
        onFocus={() => preloadPath(path)}
        onTouchStart={() => preloadPath(path)}
        aria-current={active ? 'page' : undefined}
        sx={{
          flex: 1,
          height: '100%',
          position: 'relative',
          zIndex: 1,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          color: active ? 'primary.light' : 'text.secondary',
          transition: 'color 0.18s ease',
          '&:hover': { color: active ? 'primary.light' : 'text.primary' },
        }}
      >
        <Box
          component={motion.span}
          animate={{ y: active ? -1 : 0 }}
          transition={{ type: 'spring', stiffness: 500, damping: 32 }}
          sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 0.25 }}
        >
          <Box
            component={motion.span}
            animate={{ scale: active ? 1.12 : 1 }}
            transition={{ type: 'spring', stiffness: 520, damping: 24 }}
            sx={{ display: 'flex' }}
          >
            <Icon sx={{ fontSize: 23 }} />
          </Box>
          <Typography
            component="span"
            sx={{
              fontSize: 11,
              fontWeight: active ? 700 : 500,
              letterSpacing: 0.2,
              lineHeight: 1,
            }}
          >
            {label}
          </Typography>
        </Box>
      </ButtonBase>
    );
  };

  return (
    <Box
      ref={navRef}
      component="nav"
      aria-label="Navegación inferior"
      sx={{
        display: { xs: 'flex', md: 'none' },
        position: 'fixed',
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: theme.zIndex.appBar,
        // El fondo llega hasta el borde de la pantalla; los tabs quedan por
        // encima del área segura (home indicator de iOS / barra de multitarea).
        height: `calc(${BOTTOM_NAV_HEIGHT}px + ${SAFE_AREA_BOTTOM})`,
        pb: SAFE_AREA_BOTTOM,
      }}
    >
      {/* Fondo de la barra con la muesca del FAB dibujada como path. Sin
          backdrop-filter ni mask-image: en iOS ese combo hace que la capa
          desaparezca al hacer scroll. */}
      {navWidth > 0 ? (
        <Box
          component="svg"
          aria-hidden="true"
          width={navWidth}
          height="100%"
          sx={{
            position: 'absolute',
            inset: 0,
            display: 'block',
            pointerEvents: 'none',
            zIndex: 0,
          }}
        >
          <path
            d={`M 0 0 H ${centerX - notchRadius} A ${notchRadius} ${notchRadius} 0 0 0 ${centerX + notchRadius} 0 H ${navWidth} V 500 H 0 Z`}
            fill={theme.palette.background.paper}
          />
        </Box>
      ) : (
        <Box
          aria-hidden="true"
          sx={{
            position: 'absolute',
            inset: 0,
            pointerEvents: 'none',
            bgcolor: 'background.paper',
          }}
        />
      )}

      {/* Borde recto + curva en un único path, para que la unión no se pise.
          El trazo de 2px se centra en y=1px: cubre y=0..2 y queda dentro de la barra. */}
      {navWidth > 0 && (
        <Box
          component="svg"
          aria-hidden="true"
          width={navWidth}
          height={38}
          sx={{
            position: 'absolute',
            top: 0,
            left: 0,
            display: 'block',
            pointerEvents: 'none',
            zIndex: 3,
          }}
        >
          <path
            d={`M 0 1 H ${centerX - notchRadius} A ${notchRadius} ${notchRadius} 0 0 0 ${centerX + notchRadius} 1 H ${navWidth}`}
            fill="none"
            stroke={borderColor}
            strokeWidth="2"
            strokeLinejoin="round"
            strokeLinecap="butt"
            shapeRendering="geometricPrecision"
          />
        </Box>
      )}

      {renderTab(MOBILE_TABS[0])}
      {renderTab(MOBILE_TABS[1])}

      {/* Botón central apoyado en la muesca */}
      <Box sx={{ flex: 1, position: 'relative', zIndex: 2, display: 'flex', justifyContent: 'center' }}>
        <ButtonBase
          onClick={onQuickAdd}
          aria-label="Nuevo gasto"
          sx={{
            position: 'absolute',
            top: -27,
            width: 56,
            height: 56,
            borderRadius: '50%',
            bgcolor: 'primary.main',
            color: '#fff',
            boxShadow: '0 4px 12px rgba(0,0,0,0.4)',
            transition: 'transform 0.12s, background-color 0.15s',
            '&:hover': { bgcolor: 'primary.dark' },
            '&:active': { transform: 'scale(0.9)' },
          }}
        >
          <AddIcon sx={{ fontSize: 28 }} />
        </ButtonBase>
      </Box>

      {renderTab(MOBILE_TABS[2])}
      {renderTab(MOBILE_TABS[3])}
    </Box>
  );
};

export default BottomNav;
