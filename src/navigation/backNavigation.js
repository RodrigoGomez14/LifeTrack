/**
 * Marca una navegación como "volver" cuando no se puede usar `navigate(-1)`
 * (porque el destino depende de `state.from` y no del historial inmediato).
 *
 * La marca viaja en `location.state`, no en la URL: permite que `AppRoutes`
 * saltee las animaciones de entrada y que `ScrollToTop` restaure la posición
 * de la pantalla destino, igual que con el gesto atrás del navegador.
 */
export const BACK_NAVIGATION_STATE_KEY = '__lifetrackBack';

export const backNavigationState = () => ({
  [BACK_NAVIGATION_STATE_KEY]: true,
});

export const isBackNavigationState = (state) => (
  state?.[BACK_NAVIGATION_STATE_KEY] === true
);

/**
 * `POP` cubre el gesto/botón atrás del navegador y el forward. El estado
 * cubre los "atrás" internos que navegan a una ruta guardada en `state.from`.
 */
export const isBackNavigation = (location, navigationType) => (
  navigationType === 'POP' || isBackNavigationState(location?.state)
);
