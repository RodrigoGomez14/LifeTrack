import { useEffect } from 'react';
import {
  ensureFinanceYears,
  isFinanceYearLoaded,
} from '../services/financeYears';

// Pide los años que necesita una pantalla y devuelve si ya están listos.
// En modo full (cuenta sin migrar) siempre devuelve true.
// No usa estado propio: el store de finanzas cambia cuando llega la query y
// la pantalla que consume `userData` vuelve a renderizar.
export const useFinanceYears = (...years) => {
  const validYears = [...new Set(
    years.map(Number).filter((year) => Number.isInteger(year))
  )].sort((a, b) => a - b);
  const key = validYears.join('|');

  useEffect(() => {
    ensureFinanceYears(validYears).catch(() => {
      // El error se refleja como año no cargado; la pantalla no queda colgada.
    });
    // `key` representa el conjunto de años.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return validYears.every(isFinanceYearLoaded);
};
