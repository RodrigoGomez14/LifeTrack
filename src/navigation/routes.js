import { lazy } from 'react';
import { paths } from './paths';

const Home = lazy(() => import('../pages/basics/Home'));
const Gastos = lazy(() => import('../pages/finances/Gastos'));
const Ingresos = lazy(() => import('../pages/finances/Ingresos'));
const ProcesarDevolucion = lazy(() => import('../pages/finances/ProcesarDevolucion'));
const Savings = lazy(() => import('../pages/savings/Savings'));
const FundHistory = lazy(() => import('../pages/savings/FundHistory'));
const CrearFondo = lazy(() => import('../pages/savings/CrearFondo'));
const EditarARSDisponibles = lazy(() => import('../pages/savings/EditarARSDisponibles'));
const AgregarAFondo = lazy(() => import('../pages/savings/AgregarAFondo'));
const RetirarDeFondo = lazy(() => import('../pages/savings/RetirarDeFondo'));
const EditarFondo = lazy(() => import('../pages/savings/EditarFondo'));
const NewTransaction = lazy(() => import('../pages/finances/NewTransaction'));
const Exchanges = lazy(() => import('../pages/finances/Exchanges'));
const Exchange = lazy(() => import('../pages/finances/Exchange'));
const CreditCards = lazy(() => import('../pages/finances/CreditCards'));
const CreditCardDetail = lazy(() => import('../pages/finances/CreditCardDetail'));
const PagarTarjeta = lazy(() => import('../pages/finances/PagarTarjeta'));
const NuevaTarjeta = lazy(() => import('../pages/finances/NuevaTarjeta'));
const EditarTarjeta = lazy(() => import('../pages/finances/EditarTarjeta'));
const SubirResumenTC = lazy(() => import('../pages/finances/SubirResumenTC'));
const Habits = lazy(() => import('../pages/habits/Habits'));
const NewHabit = lazy(() => import('../pages/habits/NewHabit'));
const HabitDetailPage = lazy(() => import('../pages/habits/HabitDetail'));
const Jardin = lazy(() => import('../pages/plants/Jardin'));
const Plant = lazy(() => import('../pages/plants/Plant'));
const NewPlant = lazy(() => import('../pages/plants/NewPlant'));
const NewPhoto = lazy(() => import('../pages/plants/NewPhoto'));
const ArchivarPlanta = lazy(() => import('../pages/plants/ArchivarPlanta'));
const CambiarAmbiente = lazy(() => import('../pages/plants/CambiarAmbiente'));
const CambiarEtapa = lazy(() => import('../pages/plants/CambiarEtapa'));
const IndicarPeso = lazy(() => import('../pages/plants/IndicarPeso'));
const LogPlantaWizard = lazy(() => import('../pages/plants/LogPlantaWizard'));
const NuevaPoda = lazy(() => import('../pages/plants/NuevaPoda'));
const NuevaSolucion = lazy(() => import('../pages/plants/NuevaSolucion'));
const NuevoInsecticida = lazy(() => import('../pages/plants/NuevoInsecticida'));
const NuevoAditivo = lazy(() => import('../pages/plants/NuevoAditivo'));
const NuevoSuplemento = lazy(() => import('../pages/plants/NuevoSuplemento'));
const NuevoTransplante = lazy(() => import('../pages/plants/NuevoTransplante'));
const Ambientes = lazy(() => import('../pages/plants/Ambientes'));
const Nutrientes = lazy(() => import('../pages/plants/Nutrientes'));
const CrearNutriente = lazy(() => import('../pages/plants/CrearNutriente'));
const CrearInsecticida = lazy(() => import('../pages/plants/CrearInsecticida'));
const CrearDosis = lazy(() => import('../pages/plants/CrearDosis'));
const Configuracion = lazy(() => import('../pages/basics/Configuracion'));
const Perfil = lazy(() => import('../pages/basics/Perfil'));
const Ayuda = lazy(() => import('../pages/basics/Ayuda'));
const NuevaNotificacion = lazy(() => import('../pages/basics/NuevaNotificacion'));
const TestAnimation = lazy(() => import('../pages/basics/TestAnimation'));

/**
 * Manifiesto único de navegación (URLs canónicas).
 *
 * Cada ruta declara:
 * - `module`: a qué módulo pertenece (lo usa el menú para marcarse).
 * - `title`: título por defecto del AppBar (la página puede pisarlo con datos).
 * - `parent`: id de la ruta "padre". Define el botón atrás y la jerarquía
 *   interna (no se muestra en pantalla).
 * - `element`: componente de la página.
 * - `wizard`: la página es un flujo full-screen (`WizardShell`). Se muestra
 *   como overlay sobre la pantalla anterior (que queda montada y difuminada
 *   detrás del backdrop). Si se entra directo por URL, se envuelve en `Layout`
 *   para que el desktop no quede sin chrome. Las páginas wizard no deben
 *   renderizar `Layout` por su cuenta.
 *
 * Las URLs viejas viven en `LEGACY_ROUTES` y solo redirigen. Se pueden borrar
 * cuando ya no haya accesos directos guardados.
 */
export const ROUTES = [
  // Home
  { id: 'home', path: '/', module: 'home', title: 'Home', element: Home },

  // Finanzas — gastos e ingresos
  { id: 'expenses', path: '/finanzas/gastos', module: 'expenses', title: 'Gastos', element: Gastos },
  { id: 'income', path: '/finanzas/ingresos', module: 'income', title: 'Ingresos', element: Ingresos },
  {
    id: 'refund',
    path: '/finanzas/devoluciones',
    module: 'expenses',
    parent: 'expenses',
    title: 'Procesar devolución',
    wizard: true,
    element: ProcesarDevolucion,
  },
  {
    id: 'transaction-new',
    path: '/finanzas/movimientos/nuevo',
    module: 'expenses',
    parent: 'expenses',
    title: 'Nuevo movimiento',
    wizard: true,
    element: NewTransaction,
  },

  // Finanzas — tarjetas
  { id: 'cards', path: '/finanzas/tarjetas', module: 'cards', title: 'Tarjetas', element: CreditCards },
  {
    id: 'card-detail',
    path: '/finanzas/tarjetas/:cardId',
    module: 'cards',
    parent: 'cards',
    title: 'Tarjeta',
    element: CreditCardDetail,
  },
  {
    id: 'card-pay',
    path: '/finanzas/tarjetas/pagar',
    module: 'cards',
    parent: 'cards',
    title: 'Pagar tarjeta',
    wizard: true,
    element: PagarTarjeta,
  },
  {
    id: 'card-new',
    path: '/finanzas/tarjetas/nueva',
    module: 'cards',
    parent: 'cards',
    title: 'Nueva tarjeta',
    wizard: true,
    element: NuevaTarjeta,
  },
  {
    id: 'card-edit',
    path: '/finanzas/tarjetas/:cardId/editar',
    module: 'cards',
    parent: 'card-detail',
    title: 'Editar tarjeta',
    element: EditarTarjeta,
  },
  {
    id: 'card-statement',
    path: '/finanzas/tarjetas/:cardId/resumen',
    module: 'cards',
    parent: 'card-detail',
    title: 'Subir resumen',
    wizard: true,
    element: SubirResumenTC,
  },

  // Finanzas — exchange
  { id: 'exchanges', path: '/finanzas/exchanges', module: 'exchanges', title: 'Exchange', element: Exchanges },
  {
    id: 'exchange-new',
    path: '/finanzas/exchanges/nuevo',
    module: 'exchanges',
    parent: 'exchanges',
    title: 'Nuevo exchange',
    wizard: true,
    element: Exchange,
  },

  // Ahorros
  { id: 'savings', path: '/ahorros', module: 'savings', title: 'Ahorros', element: Savings },
  {
    id: 'savings-history',
    path: '/ahorros/:fundId',
    module: 'savings',
    parent: 'savings',
    title: 'Historial del fondo',
    // En este detalle Tab no tiene otra función: en desktop recorre módulos.
    drawerTab: true,
    element: FundHistory,
  },
  {
    id: 'savings-new',
    path: '/ahorros/nuevo',
    module: 'savings',
    parent: 'savings',
    title: 'Nuevo fondo',
    wizard: true,
    element: CrearFondo,
  },
  {
    id: 'savings-adjust',
    path: '/ahorros/ajustar',
    module: 'savings',
    parent: 'savings',
    title: 'Editar ARS disponibles',
    wizard: true,
    element: EditarARSDisponibles,
  },
  {
    id: 'savings-add',
    path: '/ahorros/:fundId/agregar',
    module: 'savings',
    parent: 'savings',
    title: 'Agregar al fondo',
    wizard: true,
    element: AgregarAFondo,
  },
  {
    id: 'savings-withdraw',
    path: '/ahorros/:fundId/retirar',
    module: 'savings',
    parent: 'savings',
    title: 'Retirar del fondo',
    wizard: true,
    element: RetirarDeFondo,
  },
  {
    id: 'savings-edit',
    path: '/ahorros/:fundId/editar',
    module: 'savings',
    parent: 'savings',
    title: 'Editar fondo',
    element: EditarFondo,
  },

  // Hábitos
  { id: 'habits', path: '/habitos', module: 'habits', title: 'Hábitos', element: Habits },
  {
    id: 'habit-new',
    path: '/habitos/nuevo',
    module: 'habits',
    parent: 'habits',
    title: 'Nuevo hábito',
    wizard: true,
    element: NewHabit,
  },
  {
    id: 'habit-detail',
    path: '/habitos/:habitId',
    module: 'habits',
    parent: 'habits',
    title: 'Detalle del hábito',
    element: HabitDetailPage,
  },

  // Plantas
  { id: 'plants', path: '/plantas', module: 'plants', title: 'Plantas', element: Jardin },
  {
    id: 'plant-detail',
    path: '/plantas/:plantId',
    module: 'plants',
    parent: 'plants',
    title: 'Planta',
    element: Plant,
  },
  {
    id: 'plant-new',
    path: '/plantas/nueva',
    module: 'plants',
    parent: 'plants',
    title: 'Nueva planta',
    wizard: true,
    element: NewPlant,
  },

  // Plantas — acciones multi-planta (preselección opcional por ?plantId=)
  {
    id: 'plant-photo',
    path: '/plantas/foto',
    module: 'plants',
    parent: 'plants',
    title: 'Nueva foto',
    wizard: true,
    element: NewPhoto,
  },
  {
    id: 'plant-log',
    path: '/plantas/log',
    module: 'plants',
    parent: 'plants',
    title: 'Log diario',
    wizard: true,
    element: LogPlantaWizard,
  },
  {
    id: 'plant-solution',
    path: '/plantas/solucion',
    module: 'plants',
    parent: 'plants',
    title: 'Nueva solución',
    wizard: true,
    element: NuevaSolucion,
  },
  {
    id: 'plant-supplement',
    path: '/plantas/suplemento',
    module: 'plants',
    parent: 'plants',
    title: 'Suplemento',
    wizard: true,
    element: NuevoSuplemento,
  },
  {
    id: 'plant-insecticide',
    path: '/plantas/insecticida',
    module: 'plants',
    parent: 'plants',
    title: 'Insecticida',
    wizard: true,
    element: NuevoInsecticida,
  },
  {
    id: 'plant-additive',
    path: '/plantas/aditivo',
    module: 'plants',
    parent: 'plants',
    title: 'Aditivo foliar',
    wizard: true,
    element: NuevoAditivo,
  },
  {
    id: 'plant-pruning',
    path: '/plantas/poda',
    module: 'plants',
    parent: 'plants',
    title: 'Poda',
    wizard: true,
    element: NuevaPoda,
  },
  {
    id: 'plant-transplant',
    path: '/plantas/transplante',
    module: 'plants',
    parent: 'plants',
    title: 'Transplante',
    wizard: true,
    element: NuevoTransplante,
  },

  // Plantas — acciones de una sola planta
  {
    id: 'plant-stage',
    path: '/plantas/:plantId/etapa',
    module: 'plants',
    parent: 'plant-detail',
    title: 'Cambiar etapa',
    wizard: true,
    element: CambiarEtapa,
  },
  {
    id: 'plant-weight',
    path: '/plantas/:plantId/peso',
    module: 'plants',
    parent: 'plant-detail',
    title: 'Indicar peso',
    wizard: true,
    element: IndicarPeso,
  },
  {
    id: 'plant-archive',
    path: '/plantas/:plantId/archivar',
    module: 'plants',
    parent: 'plant-detail',
    title: 'Archivar planta',
    wizard: true,
    element: ArchivarPlanta,
  },
  {
    id: 'plant-environment',
    path: '/plantas/:plantId/ambiente',
    module: 'plants',
    parent: 'plant-detail',
    title: 'Cambiar ambiente',
    wizard: true,
    element: CambiarAmbiente,
  },

  // Plantas — ambientes y nutrientes
  {
    id: 'environments',
    path: '/plantas/ambientes',
    module: 'environments',
    title: 'Ambientes',
    element: Ambientes,
  },
  {
    id: 'nutrients',
    path: '/plantas/nutrientes',
    module: 'nutrients',
    title: 'Nutrientes & Insecticidas',
    element: Nutrientes,
  },
  {
    id: 'nutrient-new',
    path: '/plantas/nutrientes/nuevo',
    module: 'nutrients',
    parent: 'nutrients',
    title: 'Nuevo nutriente',
    wizard: true,
    element: CrearNutriente,
  },
  {
    id: 'insecticide-new',
    path: '/plantas/nutrientes/insecticidas/nuevo',
    module: 'nutrients',
    parent: 'nutrients',
    title: 'Nuevo insecticida',
    wizard: true,
    element: CrearInsecticida,
  },
  {
    id: 'dose-new',
    path: '/plantas/nutrientes/dosis',
    module: 'nutrients',
    parent: 'nutrients',
    title: 'Nueva dosis',
    wizard: true,
    element: CrearDosis,
  },

  // Ajustes
  {
    id: 'settings',
    path: '/ajustes',
    module: 'settings',
    title: 'Configuración',
    element: Configuracion,
  },
  {
    id: 'profile',
    path: '/ajustes/perfil',
    module: 'settings',
    parent: 'settings',
    title: 'Mi Perfil',
    element: Perfil,
  },
  {
    id: 'help',
    path: '/ajustes/ayuda',
    module: 'settings',
    title: 'Ayuda',
    element: Ayuda,
  },
  {
    id: 'notification-new',
    path: '/ajustes/notificaciones/nueva',
    module: 'settings',
    parent: 'settings',
    title: 'Nueva notificación',
    wizard: true,
    element: NuevaNotificacion,
  },
  {
    id: 'animation-test',
    path: '/ajustes/animacion',
    module: 'settings',
    parent: 'settings',
    title: 'Test animación',
    element: TestAnimation,
  },
];

/**
 * URLs legacy. Solo redirigen a la canónica conservando query y state.
 * No declaran `module`: nunca llegan a renderizar una página.
 */
export const LEGACY_ROUTES = [
  { id: 'legacy-expenses', path: '/gastos', redirectTo: paths.expenses },
  { id: 'legacy-income', path: '/ingresos', redirectTo: paths.income },
  { id: 'legacy-refund', path: '/ProcesarDevolucion', redirectTo: paths.refund },
  { id: 'legacy-transaction-new', path: '/nuevoMovimiento', redirectTo: paths.transactionNew },
  { id: 'legacy-exchanges', path: '/exchanges', redirectTo: paths.exchanges },
  { id: 'legacy-exchange-new', path: '/exchange', redirectTo: paths.exchangeNew },

  { id: 'legacy-cards', path: '/tarjetas', redirectTo: paths.cards },
  {
    id: 'legacy-card-detail',
    path: '/tarjeta',
    redirectTo: '/finanzas/tarjetas/:id',
    pathParam: 'id',
    fallback: paths.cards,
  },
  { id: 'legacy-card-pay', path: '/PagarTarjeta', redirectTo: paths.cardPay() },
  { id: 'legacy-card-new', path: '/nuevaTarjeta', redirectTo: paths.cardNew },
  {
    id: 'legacy-card-edit',
    path: '/editarTarjeta/:cardId',
    redirectTo: '/finanzas/tarjetas/:cardId/editar',
  },
  {
    id: 'legacy-card-statement',
    path: '/subirResumen/:cardId',
    redirectTo: '/finanzas/tarjetas/:cardId/resumen',
  },

  { id: 'legacy-savings-new', path: '/nuevoFondo', redirectTo: paths.savingsNew },
  {
    id: 'legacy-savings-history',
    path: '/HistorialFondo/:fundId',
    redirectTo: '/ahorros/:fundId',
  },
  {
    id: 'legacy-savings-add',
    path: '/agregarFondos/:fundId',
    redirectTo: '/ahorros/:fundId/agregar',
  },
  {
    id: 'legacy-savings-withdraw',
    path: '/retirarFondos/:fundId',
    redirectTo: '/ahorros/:fundId/retirar',
  },
  {
    id: 'legacy-savings-edit',
    path: '/editarFondo/:fundId',
    redirectTo: '/ahorros/:fundId/editar',
  },

  { id: 'legacy-habits', path: '/Habitos', redirectTo: paths.habits },
  { id: 'legacy-habits-list', path: '/HabitosList', redirectTo: paths.habits },
  { id: 'legacy-habit-new', path: '/NuevoHabito', redirectTo: paths.habitNew },
  {
    id: 'legacy-habit-detail',
    path: '/DetalleHabito/:habitId',
    redirectTo: '/habitos/:habitId',
  },

  { id: 'legacy-jardin', path: '/Jardin', redirectTo: paths.plants },
  {
    id: 'legacy-plant-detail',
    path: '/Planta',
    redirectTo: '/plantas/:id',
    pathParam: 'id',
    fallback: paths.plants,
  },
  { id: 'legacy-plant-new', path: '/NuevaPlanta', redirectTo: paths.plantNew },
  {
    id: 'legacy-plant-photo',
    path: '/NuevaFoto',
    redirectTo: paths.plantPhoto(),
    moveToQuery: { id: 'plantId' },
  },
  {
    id: 'legacy-plant-log',
    path: '/LogPlanta',
    redirectTo: paths.plantLog(),
    moveToQuery: { id: 'plantId' },
  },
  {
    id: 'legacy-plant-solution',
    path: '/NuevaSolucion',
    redirectTo: paths.plantSolution(),
    moveToQuery: { id: 'plantId' },
  },
  {
    id: 'legacy-plant-supplement',
    path: '/NuevoSuplemento',
    redirectTo: paths.plantSupplement(),
    moveToQuery: { id: 'plantId' },
  },
  {
    id: 'legacy-plant-insecticide',
    path: '/NuevoInsecticida',
    redirectTo: paths.plantInsecticide(),
    moveToQuery: { id: 'plantId' },
  },
  {
    id: 'legacy-plant-pruning',
    path: '/NuevaPoda',
    redirectTo: paths.plantPruning(),
    moveToQuery: { id: 'plantId' },
  },
  {
    id: 'legacy-plant-transplant',
    path: '/NuevoTransplante',
    redirectTo: paths.plantTransplant(),
    moveToQuery: { id: 'plantId' },
  },
  {
    id: 'legacy-plant-stage',
    path: '/CambiarEtapa',
    redirectTo: '/plantas/:id/etapa',
    pathParam: 'id',
    fallback: paths.plants,
  },
  {
    id: 'legacy-plant-weight',
    path: '/IndicarPeso',
    redirectTo: '/plantas/:id/peso',
    pathParam: 'id',
    fallback: paths.plants,
  },
  {
    id: 'legacy-plant-archive',
    path: '/ArchivarPlanta',
    redirectTo: '/plantas/:id/archivar',
    pathParam: 'id',
    fallback: paths.plants,
  },
  {
    id: 'legacy-plant-environment',
    path: '/CambiarAmbiente',
    redirectTo: '/plantas/:id/ambiente',
    pathParam: 'id',
    fallback: paths.plants,
  },

  { id: 'legacy-environments', path: '/ambientes', redirectTo: paths.environments },
  { id: 'legacy-nutrients', path: '/nutrientes', redirectTo: paths.nutrients },
  { id: 'legacy-aditives', path: '/Aditivos', redirectTo: paths.nutrients },
  { id: 'legacy-nutrient-new', path: '/CrearNutriente', redirectTo: paths.nutrientNew },
  { id: 'legacy-insecticide-new', path: '/crearInsecticida', redirectTo: paths.insecticideNew },
  { id: 'legacy-aditive-new', path: '/NuevoAditivo', redirectTo: paths.insecticideNew },
  { id: 'legacy-aditive-create', path: '/CrearAditivo', redirectTo: paths.insecticideNew },
  {
    id: 'legacy-dose-new',
    path: '/CrearDosis',
    redirectTo: paths.doseNew(),
    moveToQuery: { id: 'entryId' },
  },

  { id: 'legacy-settings', path: '/Configuracion', redirectTo: paths.settings },
  { id: 'legacy-profile', path: '/Perfil', redirectTo: paths.profile },
  { id: 'legacy-help', path: '/ayuda', redirectTo: paths.help },
  { id: 'legacy-notification-new', path: '/nuevaNotificacion', redirectTo: paths.notificationNew },
  { id: 'legacy-animation-test', path: '/test-animacion', redirectTo: paths.animationTest },
  { id: 'legacy-login', path: '/login', redirectTo: paths.home },
  { id: 'legacy-register', path: '/register', redirectTo: paths.home },

  { id: 'not-found', path: '*', redirectTo: paths.home },
];

export const ALL_ROUTES = [...ROUTES, ...LEGACY_ROUTES];

const ROUTES_BY_ID = new Map(ROUTES.map((route) => [route.id, route]));

export const getRouteById = (id) => ROUTES_BY_ID.get(id) || null;

export const getParentRoute = (route) => (route?.parent ? getRouteById(route.parent) : null);
