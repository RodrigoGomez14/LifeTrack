import { useEffect, useRef, useState } from 'react';

const scheduleFrame = (callback) => {
  if (typeof requestAnimationFrame === 'function') return requestAnimationFrame(callback);
  return setTimeout(callback, 0);
};

const cancelFrame = (id) => {
  if (typeof cancelAnimationFrame === 'function') cancelAnimationFrame(id);
  else clearTimeout(id);
};

/**
 * Devuelve `value`, pero retrasa sus cambios hasta después del próximo frame
 * pintado.
 *
 * Pensado para animaciones de gráficos: cambiar de mes re-renderiza toda la
 * página (KPIs, listas, otras cards) y ese trabajo bloquea el hilo principal.
 * Si el gráfico recibe la serie nueva en ese mismo commit, cuando su animación
 * arranca el tiempo ya se consumió y salta directo al resultado final. Con este
 * defer el gráfico conserva la serie anterior mientras se pinta el resto de la
 * pantalla y recibe la nueva recién cuando el navegador puede animar de verdad.
 *
 * `value` debe ser una referencia estable entre renders (por ejemplo, el
 * resultado de un `useMemo`); si cambia en cada render, el defer no termina.
 */
export const useDeferredAfterPaint = (value) => {
  const [displayed, setDisplayed] = useState(value);
  const isFirstRender = useRef(true);

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return undefined;
    }

    let secondFrame = 0;
    const firstFrame = scheduleFrame(() => {
      secondFrame = scheduleFrame(() => setDisplayed(value));
    });

    return () => {
      cancelFrame(firstFrame);
      if (secondFrame) cancelFrame(secondFrame);
    };
  }, [value]);

  return displayed;
};

export default useDeferredAfterPaint;
