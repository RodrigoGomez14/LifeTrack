import HomeOutlinedIcon from '@mui/icons-material/HomeOutlined';
import AccountBalanceWalletOutlinedIcon from '@mui/icons-material/AccountBalanceWalletOutlined';
import CreditCardOutlinedIcon from '@mui/icons-material/CreditCardOutlined';
import CurrencyExchangeOutlinedIcon from '@mui/icons-material/CurrencyExchange';
import TrendingDownOutlinedIcon from '@mui/icons-material/TrendingDownOutlined';
import TrendingUpOutlinedIcon from '@mui/icons-material/TrendingUpOutlined';
import SavingsOutlinedIcon from '@mui/icons-material/SavingsOutlined';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import ScienceOutlinedIcon from '@mui/icons-material/ScienceOutlined';
import MeetingRoomOutlinedIcon from '@mui/icons-material/MeetingRoomOutlined';

import CannabisIcon from '../components/icons/CannabisIcon';
import { paths } from './paths';

/**
 * Módulos de la app. Cada ruta del manifiesto declara a cuál pertenece y de ahí
 * salen el ítem activo del Drawer, el tab activo del BottomNav y el título.
 *
 * `path` es la pantalla de entrada del módulo (el destino al tocarlo en el menú).
 * `settings` no tiene ítem en el Drawer: agrupa Configuración, Perfil y Ayuda,
 * que se abren desde el menú del avatar.
 */
export const MODULES = {
  home: {
    label: 'Home',
    path: '/',
    icon: HomeOutlinedIcon,
    color: 'primary',
  },
  expenses: {
    label: 'Gastos',
    path: paths.expenses,
    icon: TrendingDownOutlinedIcon,
    color: 'error',
  },
  income: {
    label: 'Ingresos',
    path: paths.income,
    icon: TrendingUpOutlinedIcon,
    color: 'success',
  },
  cards: {
    label: 'Tarjetas',
    path: paths.cards,
    icon: CreditCardOutlinedIcon,
    color: 'warning',
  },
  exchanges: {
    label: 'Exchange',
    path: paths.exchanges,
    icon: CurrencyExchangeOutlinedIcon,
    color: 'info',
  },
  savings: {
    label: 'Ahorros',
    path: paths.savings,
    icon: SavingsOutlinedIcon,
    color: 'secondary',
  },
  plants: {
    label: 'Plantas',
    path: paths.plants,
    icon: CannabisIcon,
    color: 'success',
  },
  nutrients: {
    label: 'Nutrientes & Insecticidas',
    path: paths.nutrients,
    icon: ScienceOutlinedIcon,
    color: '#7c4dff',
  },
  environments: {
    label: 'Ambientes',
    path: paths.environments,
    icon: MeetingRoomOutlinedIcon,
    color: '#26c6da',
  },
  habits: {
    label: 'Hábitos',
    path: paths.habits,
    icon: CheckCircleOutlineIcon,
    color: '#ec407a',
  },
  settings: {
    label: 'Configuración',
    path: paths.settings,
  },
};

// Agrupa ids de módulos con su metadata, para que Drawer no repita imports.
const items = (ids) => ids.map((id) => ({ id, ...MODULES[id] }));

// Secciones del Drawer. Solo cambia la agrupación visual; el módulo activo
// se resuelve por id, no por prefijo de URL.
export const NAV_SECTIONS = [
  { id: 'home', items: items(['home']) },
  {
    id: 'finances',
    label: 'FINANZAS',
    items: items(['expenses', 'income', 'cards', 'exchanges', 'savings']),
  },
  {
    id: 'plants',
    label: 'PLANTAS',
    items: items(['plants', 'nutrients', 'environments']),
  },
  { id: 'habits', items: items(['habits']) },
];

// Ítems del Drawer aplanados, en el mismo orden en que se ven. Es el orden que
// recorre el atajo Tab / Shift+Tab de desktop.
export const DRAWER_MODULES = NAV_SECTIONS.flatMap((section) => section.items);

/**
 * Índice del módulo del Drawer cuya pantalla de entrada es `route`.
 * Devuelve -1 en detalles, wizards y cualquier pantalla que no sea "madre".
 */
export const getDrawerModuleIndexForRoute = (route) => (
  route ? DRAWER_MODULES.findIndex((module) => module.path === route.path) : -1
);

/**
 * Tabs del BottomNav (mobile). Cada tab agrupa módulos completos: "Plantas"
 * cubre también Nutrientes y Ambientes, "Finanzas" cubre Gastos, Ingresos,
 * Exchange y Ahorros. Tarjetas queda aparte porque tiene tab propia.
 */
export const MOBILE_TABS = [
  {
    id: 'home',
    path: paths.home,
    label: 'Home',
    Icon: HomeOutlinedIcon,
    modules: ['home'],
  },
  {
    id: 'finances',
    path: paths.expenses,
    label: 'Finanzas',
    Icon: AccountBalanceWalletOutlinedIcon,
    modules: ['expenses', 'income', 'exchanges', 'savings'],
  },
  {
    id: 'plants',
    path: paths.plants,
    label: 'Plantas',
    Icon: CannabisIcon,
    modules: ['plants', 'nutrients', 'environments'],
  },
  {
    id: 'cards',
    path: paths.cards,
    label: 'Tarjetas',
    Icon: CreditCardOutlinedIcon,
    modules: ['cards'],
  },
];
