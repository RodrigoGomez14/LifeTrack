// Helpers de accesibilidad para flujos keyboard-first (desktop).
//
// - Los controles nativos (`button`, `a`, inputs, etc.) ya se activan con
//   Enter/Espacio, así que no hay que interceptarlos.
// - Las Cards / Boxes clickeables son `div`s: `selectableProps` les agrega rol,
//   foco y activación por teclado.

// Controles que el navegador ya activa con Enter/Espacio, o donde el usuario
// está escribiendo (ahí Enter lo maneja el wizard, no el control).
export const NATIVE_ACTIVATION_SELECTOR =
  'button, a[href], select, input[type="checkbox"], input[type="radio"], input[type="file"], [contenteditable="true"]';

// Elementos de listas navegables con flechas dentro de un wizard. Los controles
// creados con `selectableProps` ya quedan marcados; los nativos (Chips, botones
// de opción) se marcan con `data-wizard-list-item`.
export const WIZARD_LIST_ITEM_SELECTOR =
  '[data-wizard-selectable], [data-wizard-list-item]';

// True cuando el foco está en un campo de texto: las flechas deben mover el
// cursor o cambiar la selección, no navegar la lista del wizard.
export const isTypingTarget = (target) => {
  if (!target?.closest) return false;
  return !!target.closest(
    'textarea, select, [contenteditable="true"], [role="textbox"], [role="combobox"], '
    + 'input:not([type="checkbox"]):not([type="radio"]):not([type="button"]):not([type="submit"]):not([type="file"])'
  );
};

// `WizardShell` marca su raíz con este atributo mientras está montado.
export const WIZARD_ROOT_SELECTOR = '[data-wizard-root]';

// True mientras haya un wizard abierto. `AppRoutes` mantiene la página de
// origen montada detrás del overlay (para conservar su estado), pero el teclado
// pertenece al wizard: los atajos globales de la página de fondo (volver con
// Esc/Backspace/Delete, flechas, etc.) no deben ejecutarse.
export const isWizardOpen = () => (
  typeof document !== 'undefined' && !!document.querySelector(WIZARD_ROOT_SELECTOR)
);

// Controles custom (divs con rol) que el navegador NO activa solo.
export const SYNTHETIC_CONTROL_SELECTOR =
  '[role="button"], [role="checkbox"], [role="radio"], [role="switch"], [role="option"], [role="menuitem"], [role="tab"]';

export const isNativeActivationTarget = (target) =>
  !!target?.closest?.(NATIVE_ACTIVATION_SELECTOR);

export const findSyntheticControl = (target) => {
  const control = target?.closest?.(SYNTHETIC_CONTROL_SELECTOR);
  if (!control) return null;
  if (control.getAttribute('aria-disabled') === 'true' || control.hasAttribute('disabled')) return null;
  return control;
};

/**
 * Devuelve el elemento más cercano en una dirección dentro de una grilla que
 * puede envolver en varias filas/columnas. Compara los centros de los rects:
 * la distancia en el eje de movimiento manda y el desvío en el eje
 * perpendicular se penaliza para preferir la misma fila/columna.
 *
 * `direction`: 'left' | 'right' | 'up' | 'down'.
 */
export const findClosestInDirection = (items, current, direction) => {
  const vector = {
    left: [-1, 0],
    right: [1, 0],
    up: [0, -1],
    down: [0, 1],
  }[direction];
  if (!vector || !current || !items?.length) return null;

  const currentRect = current.getBoundingClientRect();
  const originX = currentRect.left + currentRect.width / 2;
  const originY = currentRect.top + currentRect.height / 2;

  let best = null;
  let bestScore = Infinity;

  items.forEach((item) => {
    if (item === current) return;
    const rect = item.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const dx = rect.left + rect.width / 2 - originX;
    const dy = rect.top + rect.height / 2 - originY;
    const forward = dx * vector[0] + dy * vector[1];
    // Sólo cuentan los elementos que están en la dirección pedida.
    if (forward <= 0) return;
    const cross = Math.abs(dx * vector[1] - dy * vector[0]);
    const score = forward + cross * 2.5;
    if (score < bestScore) {
      bestScore = score;
      best = item;
    }
  });

  return best;
};

/**
 * Convierte una Card/Box clickeable en un control operable con teclado.
 *
 * `role`: 'button' (default), 'checkbox' o 'radio'.
 * Devuelve `onClick`, así que reemplaza al onClick existente.
 */
export const selectableProps = ({
  onActivate,
  selected = false,
  disabled = false,
  role = 'button',
  label,
} = {}) => ({
  role,
  tabIndex: disabled ? -1 : 0,
  'aria-disabled': disabled || undefined,
  'aria-label': label,
  ...(role === 'button'
    ? { 'aria-pressed': !!selected }
    : { 'aria-checked': !!selected }),
  'data-wizard-selectable': '',
  onClick: disabled ? undefined : onActivate,
  onKeyDown: (event) => {
    if (disabled) return;
    if (event.key !== 'Enter' && event.key !== ' ' && event.key !== 'Spacebar') return;
    event.preventDefault();
    event.stopPropagation();
    onActivate?.();
  },
});
