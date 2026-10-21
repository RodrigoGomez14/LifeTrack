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

import CannabisIcon from '../icons/CannabisIcon';

// Fuente única de navegación. Drawer y BottomNav derivan de acá.

export const NAV_SECTIONS = [
  {
    items: [{ path: '/', icon: HomeOutlinedIcon, label: 'Home', color: 'primary' }],
  },
  {
    label: 'FINANZAS',
    items: [
      { path: '/gastos', icon: TrendingDownOutlinedIcon, label: 'Gastos', color: 'error' },
      { path: '/ingresos', icon: TrendingUpOutlinedIcon, label: 'Ingresos', color: 'success' },
      { path: '/tarjetas', icon: CreditCardOutlinedIcon, label: 'Tarjetas', color: 'warning' },
      { path: '/exchanges', icon: CurrencyExchangeOutlinedIcon, label: 'Exchange', color: 'info' },
      { path: '/ahorros', icon: SavingsOutlinedIcon, label: 'Ahorros', color: 'secondary' },
    ],
  },
  {
    label: 'PLANTAS',
    items: [
      { path: '/plantas', icon: CannabisIcon, label: 'Plantas', color: 'success' },
      { path: '/nutrientes', icon: ScienceOutlinedIcon, label: 'Nutrientes & Insecticidas', color: '#7c4dff' },
      { path: '/ambientes', icon: MeetingRoomOutlinedIcon, label: 'Ambientes', color: '#26c6da' },
    ],
  },
  {
    items: [{ path: '/Habitos', icon: CheckCircleOutlineIcon, label: 'Hábitos', color: '#ec407a' }],
  },
];

const financePaths = NAV_SECTIONS
  .find((section) => section.label === 'FINANZAS')
  .items.map((item) => item.path);

export const MOBILE_TABS = [
  { path: '/', label: 'Home', Icon: HomeOutlinedIcon },
  {
    path: '/gastos',
    label: 'Finanzas',
    Icon: AccountBalanceWalletOutlinedIcon,
    matchPaths: [...financePaths, '/tarjeta', '/exchange'],
  },
  { path: '/plantas', label: 'Plantas', Icon: CannabisIcon },
  { path: '/Habitos', label: 'Hábitos', Icon: CheckCircleOutlineIcon },
];
