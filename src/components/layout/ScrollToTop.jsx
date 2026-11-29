import { useEffect, useLayoutEffect, useRef } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';
import { isBackNavigation } from '../../navigation/backNavigation';
import { useCurrentRoute } from '../../navigation/useCurrentRoute';

const entryKey = (location) => location.key || location.pathname;
const urlKey = (location) => `${location.pathname}${location.search}`;

/**
 * Mantiene el scroll como el navegador lo haría en una app nativa:
 * - Al entrar a una pantalla nueva, arranca arriba.
 * - Al volver, restaura la posición de esa entrada del historial (o, si el
 *   "atrás" interno creó una entrada nueva, la última posición de esa ruta).
 *
 * Los wizards se apilan sobre la pantalla anterior: al abrirlos/cerrarlos no
 * se toca el scroll del fondo.
 */
const ScrollToTop = () => {
  const location = useLocation();
  const { pathname, key } = location;
  const navigationType = useNavigationType();
  const { route } = useCurrentRoute();

  const positionsByKey = useRef(new Map());
  const positionsByUrl = useRef(new Map());
  const activeKey = useRef(entryKey(location));
  const activeUrl = useRef(urlKey(location));
  const lastY = useRef(0);
  const previousPathname = useRef(pathname);
  const previousWasWizard = useRef(false);
  const isFirstRender = useRef(true);

  // Dejar `auto`: iOS Safari necesita este modo para capturar el snapshot del
  // gesto atrás en la posición real de scroll. Con `manual`, el snapshot se
  // toma en scrollY=0 y al volver de una pantalla scrolleada se ve solo el
  // fondo. La restauración de la app sigue actuando como corrector pre-paint.
  useEffect(() => {
    if (typeof window === 'undefined' || !window.history || !('scrollRestoration' in window.history)) {
      return;
    }
    window.history.scrollRestoration = 'auto';
  }, []);

  // Guarda la posición de la entrada activa mientras el usuario scrollea.
  // Se hace en un listener (y no solo al navegar) para no perder el último
  // scroll si el navegador clampa el alto durante el cambio de pantalla.
  useEffect(() => {
    const save = () => {
      lastY.current = window.scrollY;
      positionsByKey.current.set(activeKey.current, lastY.current);
      positionsByUrl.current.set(activeUrl.current, lastY.current);
    };
    save();
    window.addEventListener('scroll', save, { passive: true });
    return () => window.removeEventListener('scroll', save);
  }, []);

  useLayoutEffect(() => {
    const currentKey = entryKey(location);
    const currentUrl = urlKey(location);
    const isWizard = Boolean(route?.wizard);
    const wasWizard = previousWasWizard.current;

    if (isFirstRender.current) {
      isFirstRender.current = false;
      activeKey.current = currentKey;
      activeUrl.current = currentUrl;
      previousPathname.current = pathname;
      previousWasWizard.current = isWizard;
      positionsByKey.current.set(currentKey, 0);
      positionsByUrl.current.set(currentUrl, 0);
      lastY.current = 0;
      window.scrollTo(0, 0);
      return;
    }

    // Cambió solo el query (mes, tab, búsqueda): conservar el scroll actual.
    if (pathname === previousPathname.current) {
      activeUrl.current = currentUrl;
      if (currentKey !== activeKey.current) {
        positionsByKey.current.set(currentKey, lastY.current);
        activeKey.current = currentKey;
      }
      previousWasWizard.current = isWizard;
      return;
    }

    const leavingKey = activeKey.current;
    const leavingUrl = activeUrl.current;

    if (!wasWizard) {
      positionsByKey.current.set(leavingKey, lastY.current);
      positionsByUrl.current.set(leavingUrl, lastY.current);
    }

    previousPathname.current = pathname;
    previousWasWizard.current = isWizard;

    // Abrir o cerrar un wizard no mueve el scroll de la pantalla de fondo.
    if (isWizard || wasWizard) {
      activeKey.current = currentKey;
      activeUrl.current = currentUrl;
      return;
    }

    // Mover la entrada activa antes de scrollear: el listener de scroll debe
    // guardar la posición nueva bajo la entrada nueva, no pisar la anterior.
    activeKey.current = currentKey;
    activeUrl.current = currentUrl;

    if (isBackNavigation(location, navigationType)) {
      const target = positionsByKey.current.has(currentKey)
        ? positionsByKey.current.get(currentKey)
        : (positionsByUrl.current.get(currentUrl) ?? 0);
      lastY.current = target;
      window.scrollTo(0, target);
    } else {
      lastY.current = 0;
      window.scrollTo(0, 0);
    }
  }, [location, pathname, key, route, navigationType]);

  return null;
};

export default ScrollToTop;
