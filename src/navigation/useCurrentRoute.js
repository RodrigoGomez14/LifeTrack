import { useMemo } from 'react';
import { useLocation, matchRoutes } from 'react-router-dom';
import { ROUTES } from './routes';

/**
 * Devuelve la ruta del manifiesto que corresponde al location actual.
 * Es la única forma en que la UI sabe "dónde está parada": módulo, título y
 * padre salen de acá, nunca de comparar strings de URL.
 */
export const useCurrentRoute = () => {
  const location = useLocation();

  const match = useMemo(() => {
    const matches = matchRoutes(ROUTES, location) || [];
    return matches[matches.length - 1] || null;
  }, [location]);

  return {
    location,
    route: match?.route || null,
    params: match?.params || {},
  };
};
