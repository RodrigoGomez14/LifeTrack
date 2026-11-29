import React, { useEffect, useState } from 'react';
import { Box } from '@mui/material';
import { useNavigate } from 'react-router-dom';
import AppBar from './AppBar';
import Drawer from './Drawer';
import BottomNav from './BottomNav';
import { useIsDesktop } from '../../hooks/useIsDesktop';
import { useCurrentRoute } from '../../navigation/useCurrentRoute';
import { getParentRoute } from '../../navigation/routes';
import { backNavigationState } from '../../navigation/backNavigation';
import { getRoutePath, isSafeInternalPath, paths } from '../../navigation/paths';
import { preloadNavigation } from '../../navigation/preload';
import { useDrawerTabNavigation } from '../../navigation/useDrawerTabNavigation';
import {
  APPBAR_SPACE,
  BOTTOM_NAV_SPACE,
  DRAWER_WIDTH,
} from '../../design-system/layoutTokens';

/**
 * `title` y `onBack` son overrides opcionales. Por defecto salen del manifiesto
 * de rutas: el título de la ruta y su padre declarado. Las páginas solo pasan
 * `title` cuando el título depende de datos (ej. el nombre de la planta).
 */
const Layout = ({ children, title, showBack, onBack }) => {
  const navigate = useNavigate();
  const isDesktop = useIsDesktop();
  const [openDrawer, setOpenDrawer] = useState(false);

  const { location, route, params } = useCurrentRoute();
  // Atajo de desktop: Tab / Shift+Tab navegan entre módulos del Drawer cuando
  // estamos en una pantalla madre (la entrada de un módulo).
  useDrawerTabNavigation({ enabled: isDesktop, route });
  const parent = getParentRoute(route);
  const parentPath = getRoutePath(parent, params);
  const routeTitle = typeof route?.title === 'function' ? route.title(params) : route?.title;
  const resolvedTitle = title ?? routeTitle ?? '';
  // `state.from` lo setean las listas al abrir un detalle: permite volver con
  // tab/mes/búsqueda intactos. Si no existe (deep link o pestaña nueva), se usa
  // el padre declarado en el manifiesto.
  const backFrom = isSafeInternalPath(location.state?.from)
    ? location.state.from
    : null;
  const resolvedShowBack = showBack ?? Boolean(parentPath || backFrom);
  // El flag de "volver" evita que la pantalla destino reproduzca sus
  // animaciones de entrada y permite restaurar su scroll.
  const resolvedOnBack = onBack ?? (
    backFrom
      ? () => navigate(backFrom, { state: backNavigationState() })
      : parentPath
        ? () => navigate(parentPath, { state: backNavigationState() })
        : undefined
  );

  const toggleDrawer = () => setOpenDrawer((v) => !v);

  // Al pasar a desktop el drawer deja de ser temporal: cerramos el estado mobile
  // para que no reaparezca abierto si se vuelve a un ancho chico.
  useEffect(() => {
    if (isDesktop) setOpenDrawer(false);
  }, [isDesktop]);

  // Preload de las pantallas de navegación principal cuando el navegador
  // queda ocioso. Se hace una sola vez por sesión.
  useEffect(() => {
    if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
      const id = window.requestIdleCallback(() => preloadNavigation(), { timeout: 2500 });
      return () => window.cancelIdleCallback(id);
    }

    const id = setTimeout(() => preloadNavigation(), 1200);
    return () => clearTimeout(id);
  }, []);

  // El "+" global abre el wizard directamente en modo Gasto.
  // El toggle del paso 1 permite cambiar a Ingreso sin salir del flujo.
  const goToNewExpense = () => navigate(paths.transactionNew, { state: { type: 'expense' } });

  return (
    <>
      <AppBar
        toggleDrawer={toggleDrawer}
        title={resolvedTitle}
        showBack={resolvedShowBack}
        onBack={resolvedOnBack}
      />
      <Drawer open={openDrawer} toggleDrawer={toggleDrawer} />
      {/* pt compensa el alto del AppBar fijo (incluido el notch en iOS).
          pb compensa la BottomNav mobile + el área segura inferior.
          ml reserva el ancho del drawer permanente en desktop. */}
      <Box
        sx={{
          pt: APPBAR_SPACE,
          pb: { xs: BOTTOM_NAV_SPACE, md: 0 },
          minHeight: '100vh',
          ml: { md: `${DRAWER_WIDTH}px` },
          position: 'relative',
        }}
      >
        {children}
      </Box>
      <BottomNav onQuickAdd={goToNewExpense} />
    </>
  );
};

export default Layout;
