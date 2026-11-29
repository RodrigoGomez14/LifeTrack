import React from 'react';
import TrendingDownIcon from '@mui/icons-material/TrendingDown';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import LocalFloristIcon from '@mui/icons-material/LocalFlorist';
import { AnimatedGroup, AnimatedItem, ActionTile } from '../../design-system';
import { paths } from '../../navigation/paths';
import { preloadPath } from '../../navigation/preload';

const ACTIONS = [
  { label: 'Gasto', route: paths.transactionNew, icon: TrendingDownIcon, color: '#e53935', state: { type: 'expense' } },
  { label: 'Ingreso', route: paths.transactionNew, icon: TrendingUpIcon, color: '#43a047', state: { type: 'income' } },
  { label: 'Log', route: paths.plantLog(), icon: LocalFloristIcon, color: '#7c4dff' },
];

// El mismo botón de acciones rápidas se usa en mobile y desktop.
const QuickActions = ({ onNavigate }) => (
  <AnimatedGroup
    sx={{
      display: 'grid',
      gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
      gap: { xs: 1.25, md: 2 },
    }}
  >
    {ACTIONS.map((action) => (
      <AnimatedItem key={action.label}>
        <ActionTile
          icon={<action.icon />}
          label={action.label}
          color={action.color}
          onClick={() => onNavigate(action.route, action.state)}
          onIntent={() => preloadPath(action.route)}
          sx={{ p: { xs: 1.25, md: 2 } }}
        />
      </AnimatedItem>
    ))}
  </AnimatedGroup>
);

export default QuickActions;
