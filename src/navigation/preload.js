import { paths } from './paths';

// Preload de chunks de navegación. Se dispara al pasar el mouse o tocar un
// link, antes del click. Así React Router no tiene que esperar el import()
// cuando la navegación ya está en curso.
const LOADERS = {
  [paths.home]: () => import('../pages/basics/Home'),
  [paths.expenses]: () => import('../pages/finances/Gastos'),
  [paths.income]: () => import('../pages/finances/Ingresos'),
  [paths.cards]: () => import('../pages/finances/CreditCards'),
  [paths.exchanges]: () => import('../pages/finances/Exchanges'),
  [paths.savings]: () => import('../pages/savings/Savings'),
  [paths.plants]: () => import('../pages/plants/Jardin'),
  [paths.nutrients]: () => import('../pages/plants/Nutrientes'),
  [paths.environments]: () => import('../pages/plants/Ambientes'),
  [paths.habits]: () => import('../pages/habits/Habits'),
  [paths.settings]: () => import('../pages/basics/Configuracion'),
  [paths.profile]: () => import('../pages/basics/Perfil'),
  [paths.help]: () => import('../pages/basics/Ayuda'),
  [paths.transactionNew]: () => import('../pages/finances/NewTransaction'),
  [paths.plantLog()]: () => import('../pages/plants/LogPlantaWizard'),
};

const started = new Set();
let navigationPreloaded = false;

export const preloadPath = (path) => {
  const cleanPath = String(path || '').split('?')[0];
  const loader = LOADERS[cleanPath];
  if (!loader || started.has(cleanPath)) return;

  started.add(cleanPath);
  loader().catch(() => {
    // Si falla (offline, deploy nuevo), permitir reintentar en el próximo intento.
    started.delete(cleanPath);
  });
};

// Precarga los chunks de las pantallas de navegación principal en tiempo
// ocioso. En mobile no hay hover, así que el preload por intención no alcanza:
// esto hace que cambiar de tab no tenga que esperar red.
export const preloadNavigation = () => {
  if (navigationPreloaded) return;
  navigationPreloaded = true;
  Object.keys(LOADERS).forEach(preloadPath);
};
