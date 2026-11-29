import { Navigate, useLocation, useParams } from 'react-router-dom';
import { resolvePath } from './paths';

/**
 * Redirect de compatibilidad para las URLs viejas.
 *
 * - `pathParam`: mueve un query param a un path param (`?id=x` → `/:id`).
 * - `moveToQuery`: renombra query params (`?id=x` → `?plantId=x`).
 * - `fallback`: destino si falta el param requerido.
 *
 * Conserva el resto del query string y el `state` de navegación, así los flujos
 * que abren wizards con `state` (ej. nuevo movimiento) no pierden contexto.
 */
const LegacyRedirect = ({ to, pathParam, moveToQuery, fallback = '/' }) => {
  const location = useLocation();
  const routeParams = useParams();
  let search = new URLSearchParams(location.search);
  const params = { ...routeParams };

  if (pathParam) {
    const rawSearch = location.search.replace(/^\?/, '');
    const fromQuery = search.get(pathParam);
    // Soporta la forma vieja `/Planta/?abc123` (id crudo, sin `id=`).
    const bareId = !fromQuery && rawSearch && !rawSearch.includes('=') ? rawSearch : null;
    const value = fromQuery || bareId;
    if (!value) return <Navigate to={fallback} replace />;
    params[pathParam] = value;
    if (fromQuery) search.delete(pathParam);
    else search = new URLSearchParams();
  }

  if (moveToQuery) {
    const rawSearch = location.search.replace(/^\?/, '');
    const bareValue = rawSearch && !rawSearch.includes('=') ? rawSearch : null;
    const mappings = Object.entries(moveToQuery);

    // Forma vieja `/NuevaFoto/?abc123` (id crudo) para un único mapping.
    if (bareValue && mappings.length === 1) {
      const [, toKey] = mappings[0];
      search = new URLSearchParams();
      search.set(toKey, bareValue);
    } else {
      mappings.forEach(([from, toKey]) => {
        const value = search.get(from);
        if (value === null) return;
        search.set(toKey, value);
        search.delete(from);
      });
    }
  }

  const [pattern, targetQuery = ''] = to.split('?');
  const pathname = resolvePath(pattern, params);
  const merged = new URLSearchParams(targetQuery);
  search.forEach((value, key) => merged.set(key, value));
  const qs = merged.toString();

  return (
    <Navigate
      to={{ pathname, search: qs ? `?${qs}` : '', hash: location.hash }}
      state={location.state}
      replace
    />
  );
};

export default LegacyRedirect;
