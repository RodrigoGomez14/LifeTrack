import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';

/**
 * Lee y escribe un query param.
 *
 * El valor vive en estado local para que la UI responda en el mismo frame
 * (búsqueda, tabs, filtros). La URL se sincroniza después del render con
 * `replace`, sin crear historial ni bloquear la interacción con la transición
 * del router.
 *
 * - Si el valor vuelve al default, se borra de la URL para mantenerla limpia.
 * - Al montar se toma el valor de la URL, por lo que los deep links siguen
 *   funcionando.
 */
export const useQueryState = (key, defaultValue = '') => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [value, setValueState] = useState(
    () => searchParams.get(key) ?? defaultValue
  );

  useEffect(() => {
    const urlValue = searchParams.get(key) ?? defaultValue;
    if (urlValue === value) return;

    setSearchParams((prev) => {
      const params = new URLSearchParams(prev);

      if (value === undefined || value === null || String(value) === String(defaultValue)) {
        params.delete(key);
      } else {
        params.set(key, String(value));
      }

      return params;
    }, { replace: true });
  }, [key, defaultValue, value, searchParams, setSearchParams]);

  const setValue = useCallback((next) => {
    setValueState((prev) => {
      const resolved = typeof next === 'function' ? next(prev) : next;
      return resolved === undefined || resolved === null ? defaultValue : resolved;
    });
  }, [defaultValue]);

  return [value, setValue];
};
