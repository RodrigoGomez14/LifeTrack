import React, { Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Route, Routes, useNavigationType } from 'react-router-dom';
import { Box, CircularProgress } from '@mui/material';
import Layout from '../components/layout/Layout';
import {
  RouteSkipEnterProvider,
  SkipEnterProvider,
} from '../design-system/AnimatedCard';
import LegacyRedirect from './LegacyRedirect';
import SliceGate from './SliceGate';
import { isBackNavigation, isBackNavigationState } from './backNavigation';
import { ALL_ROUTES } from './routes';
import { useCurrentRoute } from './useCurrentRoute';

const PLANT_SLICES = [
  'plantsActive',
  'plantsAmbientes',
  'plantsAditives',
  'plantsPlan',
];

const MODULE_SLICES = {
  plants: PLANT_SLICES,
  nutrients: PLANT_SLICES,
  environments: PLANT_SLICES,
  habits: ['habits'],
  savings: ['savingsFunds'],
  cards: ['creditCardPayments'],
};

// Slice extra que necesita una ruta puntual además de las de su módulo.
const ROUTE_SLICES = {
  profile: ['habits'],
  'plant-detail': ['plantsHistory'],
  'plant-weight': ['plantsHistory'],
  'card-pay': ['savingsFunds'],
};

const getRouteSlices = (route) => {
  const moduleSlices = MODULE_SLICES[route?.module] || [];
  const routeSlices = ROUTE_SLICES[route?.id] || [];
  return [...new Set([...moduleSlices, ...routeSlices])];
};

const RouteFallback = () => (
  <Box
    sx={{
      minHeight: '60vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
    }}
  >
    <CircularProgress />
  </Box>
);

const renderElement = (route, { wrapWizards }) => {
  const { element: Page, redirectTo, pathParam, moveToQuery, fallback, wizard } = route;

  if (redirectTo) {
    return (
      <LegacyRedirect
        to={redirectTo}
        pathParam={pathParam}
        moveToQuery={moveToQuery}
        fallback={fallback}
      />
    );
  }

  const gated = (
    <SliceGate slices={getRouteSlices(route)}>
      <Page />
    </SliceGate>
  );

  // Sin página anterior (deep link / refresh) el wizard necesita el chrome del
  // Layout para que el backdrop de desktop no quede sobre un fondo vacío.
  if (wizard && wrapWizards) {
    return <Layout>{gated}</Layout>;
  }

  return gated;
};

const renderRoutes = (location, options) => (
  <Routes location={location}>
    {ALL_ROUTES.map((route) => (
      <Route key={route.id} path={route.path} element={renderElement(route, options)} />
    ))}
  </Routes>
);

/**
 * Renderiza la app combinando página + wizard.
 *
 * Los wizards no reemplazan la pantalla anterior: se apilan encima. Mientras
 * uno está abierto, la última página "real" (no wizard) sigue montada debajo y
 * el `WizardShell` la difumina con su backdrop. Así el fondo es la pantalla
 * desde la que venimos (Gastos, Home, Ahorros, etc.), no un layout vacío.
 *
 * El estado de la página de fondo se conserva al abrir/cerrar el wizard porque
 * no se desmonta. Si se entra directo por URL a un wizard no hay página previa:
 * se renderiza solo, envuelto en `Layout`.
 */
const AppRoutes = () => {
  const { location, route } = useCurrentRoute();
  const navigationType = useNavigationType();
  const isWizard = Boolean(route?.wizard);
  const [background, setBackground] = useState(null);

  // La navegación inicial también es `POP`. No queremos saltear la entrada de
  // la primera pantalla, solo la de un "volver" real. `hasNavigated` recién se
  // activa cuando el `location` cambia, así el re-render inicial de
  // `background` no se confunde con un atrás.
  const initialLocationKey = useRef(location.key || location.pathname);
  const previousPathname = useRef(location.pathname);
  const hasNavigated = useRef(false);
  useLayoutEffect(() => {
    if ((location.key || location.pathname) !== initialLocationKey.current) {
      hasNavigated.current = true;
    }
    previousPathname.current = location.pathname;
  }, [location]);

  // Al volver, la pantalla destino ya estaba cargada y el navegador muestra su
  // snapshot durante el gesto. Reproducir el stagger encima de ese snapshot se
  // percibe como un refresh de toda la pantalla.
  //
  // Un `REPLACE` sobre el mismo pathname es una actualización dentro de la
  // pantalla (mes, tab, búsqueda, filtros). El carrusel ya muestra el panel
  // destino durante el swipe; re-animar sus hijos al asentarlo produce el mismo
  // pop. Por eso las entradas nuevas de esa misma pantalla tampoco animan.
  // Un `REPLACE` que cambia de ruta (redirect legacy) se trata como entrada.
  const isSamePageReplace = navigationType === 'REPLACE'
    && location.pathname === previousPathname.current;
  const skipEnter = isSamePageReplace
    || isBackNavigationState(location.state)
    || (hasNavigated.current && isBackNavigation(location, navigationType));

  // Guarda la última pantalla "real". Se actualiza en un layout effect: cuando
  // se navega a un wizard, el primer render ya cuenta con el fondo anterior
  // (sin flash) y, al cerrar, el overlay se desmonta de inmediato.
  useLayoutEffect(() => {
    if (!isWizard) setBackground(location);
  }, [location, isWizard]);

  const overlayBackground = isWizard ? background : null;

  // La página de fondo no debe scrollear mientras el wizard está encima.
  useEffect(() => {
    if (!overlayBackground) return undefined;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [overlayBackground]);

  return (
    <RouteSkipEnterProvider value={skipEnter}>
      <SkipEnterProvider value={skipEnter}>
        <Suspense fallback={<RouteFallback />}>
          {renderRoutes(overlayBackground || location, { wrapWizards: !overlayBackground })}
        </Suspense>
        {overlayBackground && (
          <Suspense fallback={null}>
            {renderRoutes(location, { wrapWizards: false })}
          </Suspense>
        )}
      </SkipEnterProvider>
    </RouteSkipEnterProvider>
  );
};

export default AppRoutes;
