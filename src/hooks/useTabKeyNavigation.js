import { useEffect } from 'react';

import { isTypingTarget } from '../utils/keyboard';

// Pickers, menús y dialogs manejan su propio foco: Tab no se secuestra.
const OVERLAY_SELECTOR = '.MuiPickersPopper-root, .MuiMenu-root, .MuiPopover-root, '
  + '.MuiModal-root, [role="dialog"], [role="menu"], [role="listbox"]';

const isInsideOverlay = (element) => !!element?.closest?.(OVERLAY_SELECTOR);

/**
 * Escucha Tab / Shift+Tab y delega la navegación en `onTab(direction)`.
 *
 * `onTab` recibe 1 (Tab) o -1 (Shift+Tab) y devuelve true si manejó la tecla;
 * en ese caso se hace `preventDefault` y no se mueve el foco. Si devuelve
 * false, Tab sigue su comportamiento nativo.
 *
 * Se ignora con Ctrl/Cmd/Alt, con la tecla mantenida, en campos de texto y
 * cuando hay un picker/menú/dialog abierto.
 */
export const useTabKeyNavigation = ({ enabled = true, onTab }) => {
  useEffect(() => {
    if (!enabled) return undefined;

    const onKeyDown = (event) => {
      if (event.key !== 'Tab' || event.defaultPrevented) return;
      if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;
      if (isTypingTarget(event.target) || isTypingTarget(document.activeElement)) return;
      if (isInsideOverlay(event.target) || isInsideOverlay(document.activeElement)) return;

      if (onTab(event.shiftKey ? -1 : 1, event)) event.preventDefault();
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [enabled, onTab]);
};
