import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';

const currentMonth = () => new Date().getMonth() + 1;
const currentYear = () => new Date().getFullYear();

const readMonthYear = (searchParams) => {
  const rawMonth = parseInt(searchParams.get('mes'), 10);
  const rawYear = parseInt(searchParams.get('anio'), 10);
  return {
    month: rawMonth >= 1 && rawMonth <= 12 ? rawMonth : currentMonth(),
    year: rawYear >= 2000 && rawYear <= 2100 ? rawYear : currentYear(),
  };
};

/**
 * Mes/año de una lista en la URL (`?mes=10&anio=2026`).
 *
 * El estado local es la fuente inmediata de la UI: cambiar de mes debe
 * responder en el mismo frame, igual que el día seleccionado en Plantas.
 * La URL se sincroniza después del render con `replace`; así el router no
 * bloquea la transición con `startTransition` y el cambio no crea historial.
 *
 * Al montar se toma el mes de la URL, por lo que los deep links y el botón
 * atrás siguen funcionando.
 */
export const useMonthYear = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [selected, setSelected] = useState(() => readMonthYear(searchParams));

  // La URL se actualiza recién después de que el nuevo mes ya se pintó.
  useEffect(() => {
    const url = readMonthYear(searchParams);
    if (url.month === selected.month && url.year === selected.year) return;

    setSearchParams((prev) => {
      const params = new URLSearchParams(prev);

      if (selected.month === currentMonth()) params.delete('mes');
      else params.set('mes', String(selected.month));

      if (selected.year === currentYear()) params.delete('anio');
      else params.set('anio', String(selected.year));

      return params;
    }, { replace: true });
  }, [selected.month, selected.year, searchParams, setSearchParams]);

  const setMonthYear = useCallback((nextMonth, nextYear) => {
    setSelected((prev) => (
      prev.month === nextMonth && prev.year === nextYear
        ? prev
        : { month: nextMonth, year: nextYear }
    ));
  }, []);

  const setMonth = useCallback((nextMonth) => {
    setSelected((prev) => (
      prev.month === nextMonth ? prev : { ...prev, month: nextMonth }
    ));
  }, []);

  const setYear = useCallback((nextYear) => {
    setSelected((prev) => (
      prev.year === nextYear ? prev : { ...prev, year: nextYear }
    ));
  }, []);

  return {
    month: selected.month,
    year: selected.year,
    setMonth,
    setYear,
    setMonthYear,
  };
};
