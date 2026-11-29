/**
 * URLs canónicas de la app.
 *
 * Regla: ninguna página arma URLs a mano. Todo `navigate()` / `to` usa estos
 * builders. Si cambia un path, se cambia acá y el resto sigue.
 *
 * Los ids de entidad van como path params (`/plantas/:plantId`). Los modifiers
 * opcionales (fecha, tipo, mes) van como query string.
 */

const seg = (value) => encodeURIComponent(value ?? '');

/** Agrega query string omitiendo valores vacíos. */
export const withQuery = (path, query = {}) => {
  const params = new URLSearchParams();
  Object.entries(query).forEach(([key, value]) => {
    if (value === undefined || value === null || value === '') return;
    params.set(key, value);
  });
  const qs = params.toString();
  return qs ? `${path}?${qs}` : path;
};

// Solo paths internos. Evita que un `state.from` externo abra `//evil.com`
// (que el navegador interpreta como protocol-relative) o `javascript:`.
export const isSafeInternalPath = (value) => (
  typeof value === 'string' &&
  value.startsWith('/') &&
  !value.startsWith('//') &&
  !value.startsWith('/\\')
);

export const paths = {
  // Home
  home: '/',

  // Finanzas
  expenses: '/finanzas/gastos',
  income: '/finanzas/ingresos',
  refund: '/finanzas/devoluciones',
  transactionNew: '/finanzas/movimientos/nuevo',

  // Finanzas — tarjetas
  cards: '/finanzas/tarjetas',
  cardNew: '/finanzas/tarjetas/nueva',
  cardPay: (query) => withQuery('/finanzas/tarjetas/pagar', query),
  card: (cardId) => `/finanzas/tarjetas/${seg(cardId)}`,
  cardEdit: (cardId) => `/finanzas/tarjetas/${seg(cardId)}/editar`,
  cardStatement: (cardId, query) => withQuery(`/finanzas/tarjetas/${seg(cardId)}/resumen`, query),

  // Finanzas — exchange
  exchanges: '/finanzas/exchanges',
  exchangeNew: '/finanzas/exchanges/nuevo',

  // Ahorros
  savings: '/ahorros',
  savingsNew: '/ahorros/nuevo',
  savingsAdjust: '/ahorros/ajustar',
  fund: (fundId) => `/ahorros/${seg(fundId)}`,
  fundAdd: (fundId) => `/ahorros/${seg(fundId)}/agregar`,
  fundWithdraw: (fundId) => `/ahorros/${seg(fundId)}/retirar`,
  fundEdit: (fundId) => `/ahorros/${seg(fundId)}/editar`,

  // Hábitos
  habits: '/habitos',
  habitNew: '/habitos/nuevo',
  habit: (habitId) => `/habitos/${seg(habitId)}`,

  // Plantas
  plants: '/plantas',
  plantNew: '/plantas/nueva',
  plant: (plantId) => `/plantas/${seg(plantId)}`,

  // Plantas — acciones multi-planta (preselección opcional por ?plantId=)
  plantPhoto: (plantId, query) => withQuery('/plantas/foto', { plantId, ...query }),
  plantLog: (plantId, query) => withQuery('/plantas/log', { plantId, ...query }),
  plantSolution: (plantId, query) => withQuery('/plantas/solucion', { plantId, ...query }),
  plantSupplement: (plantId, query) => withQuery('/plantas/suplemento', { plantId, ...query }),
  plantInsecticide: (plantId, query) => withQuery('/plantas/insecticida', { plantId, ...query }),
  plantAdditive: (plantId, query) => withQuery('/plantas/aditivo', { plantId, ...query }),
  plantPruning: (plantId, query) => withQuery('/plantas/poda', { plantId, ...query }),
  plantTransplant: (plantId, query) => withQuery('/plantas/transplante', { plantId, ...query }),

  // Plantas — acciones de una sola planta
  plantStage: (plantId) => `/plantas/${seg(plantId)}/etapa`,
  plantWeight: (plantId, tipo) => withQuery(`/plantas/${seg(plantId)}/peso`, { tipo }),
  plantArchive: (plantId) => `/plantas/${seg(plantId)}/archivar`,
  plantEnvironment: (plantId) => `/plantas/${seg(plantId)}/ambiente`,

  // Plantas — ambientes y nutrientes
  environments: '/plantas/ambientes',
  nutrients: '/plantas/nutrientes',
  nutrientNew: '/plantas/nutrientes/nuevo',
  insecticideNew: '/plantas/nutrientes/insecticidas/nuevo',
  doseNew: (entryId, type = 'insecticidas') =>
    withQuery('/plantas/nutrientes/dosis', { entryId, type }),

  // Ajustes
  settings: '/ajustes',
  profile: '/ajustes/perfil',
  help: '/ajustes/ayuda',
  notificationNew: '/ajustes/notificaciones/nueva',
  animationTest: '/ajustes/animacion',
};

/**
 * Resuelve un patrón de ruta con parámetros (`/ahorros/:fundId` + `{fundId}`).
 * Se usa para derivar el destino del botón atrás desde el manifiesto.
 */
export const resolvePath = (pattern, params = {}) =>
  pattern.replace(/\/:([^/]+)/g, (_, key) => `/${seg(params[key])}`);

export const getRoutePath = (route, params) => (route ? resolvePath(route.path, params) : null);
