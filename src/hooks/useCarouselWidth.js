import { useLayoutEffect, useRef, useState } from 'react';

/**
 * Mide el ancho real del contenedor del carrusel.
 *
 * Usar `window.innerWidth` descentraba los paneles en desktop: el contenido
 * arranca al lado del drawer, así que no ocupa todo el viewport.
 *
 * Devuelve la ref para colocar en el contenedor, el ancho medido y una ref
 * con el último ancho (para las animaciones sin depender del render).
 */
export const useCarouselWidth = () => {
  const containerRef = useRef(null);
  const widthRef = useRef(typeof window !== 'undefined' ? window.innerWidth : 375);
  const [width, setWidth] = useState(widthRef.current);

  useLayoutEffect(() => {
    const el = containerRef.current;
    if (!el) return undefined;

    const update = () => {
      const next = el.getBoundingClientRect().width;
      if (next > 0 && next !== widthRef.current) {
        widthRef.current = next;
        setWidth(next);
      }
    };

    update();

    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', update);
      return () => window.removeEventListener('resize', update);
    }

    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return { containerRef, width, widthRef };
};
