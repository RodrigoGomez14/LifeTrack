import { useCallback, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

import { useTabKeyNavigation } from '../hooks/useTabKeyNavigation';
import { DRAWER_MODULES, getDrawerModuleIndexForRoute } from './modules';

// La página destino monta su propio Layout (y su propio Drawer), así que el
// foco no puede resolverse desde la instancia que disparó la navegación. Este
// módulo guarda el ítem pendiente y el Layout nuevo lo enfoca al montar.
let pendingFocusModuleId = null;

/**
 * Navegación entre módulos del Drawer con Tab (solo desktop).
 *
 * En las pantallas "madre" —la entrada de cada módulo del Drawer— Tab salta a
 * la pantalla del módulo siguiente y Shift+Tab a la anterior, con wrap-around.
 * Las rutas de detalle que declaran `drawerTab: true` en el manifiesto se suman
 * al atajo (por ejemplo, el perfil de un fondo de ahorro, donde Tab no tiene
 * otra función). En el resto de detalles, wizards y formularios el atajo no se
 * activa: ahí Tab sigue moviendo el foco (WizardShell, por ejemplo, lo cicla
 * dentro del sheet).
 *
 * Al navegar, el foco queda en el ítem del Drawer: se ve dónde estamos parados
 * y el siguiente Tab sigue el orden visual.
 */
export const useDrawerTabNavigation = ({ enabled, route }) => {
  const navigate = useNavigate();
  const moduleIndex = route?.drawerTab === true
    ? DRAWER_MODULES.findIndex((module) => module.id === route.module)
    : getDrawerModuleIndexForRoute(route);
  const active = enabled && moduleIndex !== -1;

  // La navegación por Tab ya commiteó: enfocamos el ítem del Drawer destino.
  useEffect(() => {
    if (!active || !pendingFocusModuleId) return;
    const item = document.querySelector(
      `[data-drawer-module="${pendingFocusModuleId}"]`
    );
    pendingFocusModuleId = null;
    item?.focus();
  }, [active, moduleIndex]);

  const onTab = useCallback((direction) => {
    if (!active) return false;
    const count = DRAWER_MODULES.length;
    const nextModule = DRAWER_MODULES[
      (moduleIndex + direction + count) % count
    ];
    pendingFocusModuleId = nextModule.id;
    navigate(nextModule.path);
    return true;
  }, [active, moduleIndex, navigate]);

  useTabKeyNavigation({ enabled: active, onTab });
};
