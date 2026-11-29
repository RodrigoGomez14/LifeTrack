import { useEffect } from 'react';
import {
  ensureExchangeYears,
  isExchangeYearLoaded,
} from '../services/exchangeYears';

// Pide los años de exchanges que necesita la pantalla. Devuelve si el año
// seleccionado (y sus vecinos) ya están listos.
export const useExchangeYears = (...years) => {
  const validYears = [...new Set(
    years.map(Number).filter((year) => Number.isInteger(year))
  )].sort((a, b) => a - b);
  const key = validYears.join('|');

  useEffect(() => {
    ensureExchangeYears(validYears).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return validYears.every(isExchangeYearLoaded);
};
