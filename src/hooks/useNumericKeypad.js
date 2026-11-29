import { useCallback, useEffect, useRef } from 'react';

const isTypingTarget = (el) => {
  if (!el) return false;
  const tag = el.tagName;
  return (
    tag === 'INPUT'
    || tag === 'TEXTAREA'
    || tag === 'SELECT'
    || el.isContentEditable === true
  );
};

/**
 * Base compartida para todos los numpads de la app.
 *
 * - Unifica el comportamiento de los botones en pantalla (handleKeyPress).
 * - Escucha el teclado físico: dígitos, "," / ".", Backspace y Delete.
 * - Ignora la escritura dentro de inputs/textarea (para no romper TextFields).
 *
 * Enter NO se maneja acá: lo centraliza `WizardShell` (`onEnter`), así Enter
 * avanza/confirma en cualquier paso y Shift+Enter queda para salto de línea.
 *
 * Uso:
 *   const { handleKeyPress } = useNumericKeypad({
 *     value: amountStr,
 *     onChange: setAmountStr,
 *     active: step === 2,
 *   });
 *
 * `mask` (opcional) recibe los dígitos acumulados y devuelve el valor ya
 * formateado. Se usa en las mediciones del log (pH, EC, temp.): el
 * numpad no envía la coma, el formato la ubica solo.
 */
export const useNumericKeypad = ({
  value,
  onChange,
  active = true,
  allowDecimal = true,
  maxDecimals = 2,
  mask = null,
}) => {
  const valueRef = useRef(value);
  const onChangeRef = useRef(onChange);
  const maskRef = useRef(mask);

  valueRef.current = value;
  onChangeRef.current = onChange;
  maskRef.current = mask;

  const handleKeyPress = useCallback((key) => {
    const current = valueRef.current || '';
    const set = onChangeRef.current;
    if (!set) return;
    const applyMask = maskRef.current;

    if (key === 'backspace') {
      if (applyMask) {
        set(applyMask(String(current).replace(/\D/g, '').slice(0, -1)));
        return;
      }
      set(current.slice(0, -1));
      return;
    }

    if (key === ',' || key === '.') {
      // Con máscara la coma no se ingresa: la ubica el formato.
      if (applyMask || !allowDecimal || current.includes(',')) return;
      set(!current ? '0,' : `${current},`);
      return;
    }

    if (!/^[0-9]$/.test(key)) return;

    if (applyMask) {
      set(applyMask(`${String(current).replace(/\D/g, '')}${key}`));
      return;
    }

    if (current === '0') {
      set(key);
      return;
    }

    if (current.includes(',')) {
      const decimals = current.split(',')[1] || '';
      if (decimals.length >= maxDecimals) return;
    }

    set(`${current}${key}`);
  }, [allowDecimal, maxDecimals]);

  useEffect(() => {
    if (!active) return undefined;

    const onKeyDown = (event) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (isTypingTarget(event.target)) return;

      let key = null;
      if (/^[0-9]$/.test(event.key)) key = event.key;
      else if (event.key === ',' || event.key === '.') key = ',';
      else if (event.key === 'Backspace' || event.key === 'Delete') key = 'backspace';

      if (!key) return;
      event.preventDefault();
      handleKeyPress(key);
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [active, handleKeyPress]);

  return { handleKeyPress };
};

export default useNumericKeypad;
