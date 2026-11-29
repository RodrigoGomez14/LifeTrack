import React from 'react';
import {
  Box,
  IconButton,
  alpha,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import SavingsIcon from '@mui/icons-material/Savings';
import AttachMoneyIcon from '@mui/icons-material/AttachMoney';
import MonetizationOnIcon from '@mui/icons-material/MonetizationOn';
import FlagIcon from '@mui/icons-material/Flag';
import EditIcon from '@mui/icons-material/Edit';

import { PageContainer, KpiTile } from '../../design-system';
import { formatAmount } from '../../utils';
import FundsGrid from './FundsGrid';

const SavingsDesktop = ({
  funds,
  savingsARS,
  savingsUSD,
  totalFunds,
  onOpen,
  onAdd,
  onWithdraw,
  onMenu,
  onCreate,
  onEditARS,
  initialFocusFundId,
}) => {
  const theme = useTheme();
  const accent = theme.palette.secondary.main;

  const formatUSD = (n) =>
    `USD ${(n || 0).toLocaleString('es-AR', { maximumFractionDigits: 0 })}`;

  const totalTarget = funds.reduce((sum, fund) => sum + (fund.target || 0), 0);
  const goalPct = totalTarget > 0 ? Math.min(100, (totalFunds / totalTarget) * 100) : 0;

  return (
    <PageContainer wide>
      {/* KPIs */}
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { md: 'repeat(2, 1fr)', lg: '1.35fr 1fr 1fr 1fr' },
          gap: 2,
          mb: 3,
        }}
      >
        <KpiTile
          hero
          accent={accent}
          label="TOTAL EN FONDOS"
          value={formatAmount(totalFunds)}
          sub={`${funds.length} ${funds.length === 1 ? 'fondo' : 'fondos'}`}
          icon={<SavingsIcon sx={{ fontSize: 16, color: accent }} />}
        />
        <KpiTile
          icon={<AttachMoneyIcon sx={{ fontSize: 16, color: theme.palette.info.main }} />}
          label="ARS DISPONIBLES"
          value={formatAmount(savingsARS)}
          valueColor={theme.palette.info.main}
          sub="fuera de fondos"
          headerAction={(
            <IconButton
              size="small"
              aria-label="Editar ARS disponibles"
              onClick={(event) => {
                event.stopPropagation();
                onEditARS();
              }}
              sx={{
                width: 32,
                height: 32,
                color: 'text.secondary',
                '&:hover': {
                  color: 'info.main',
                  bgcolor: alpha(theme.palette.info.main, 0.08),
                },
              }}
            >
              <EditIcon sx={{ fontSize: 16 }} />
            </IconButton>
          )}
        />
        <KpiTile
          icon={<MonetizationOnIcon sx={{ fontSize: 16, color: theme.palette.primary.main }} />}
          label="USD DISPONIBLES"
          value={formatUSD(savingsUSD)}
          valueColor={theme.palette.primary.main}
          sub="fuera de fondos"
        />
        <KpiTile
          icon={<FlagIcon sx={{ fontSize: 16, color: 'text.secondary' }} />}
          label="OBJETIVOS"
          value={totalTarget > 0 ? `${Math.round(goalPct)}%` : '—'}
          sub={totalTarget > 0
            ? `${formatAmount(totalFunds)} de ${formatAmount(totalTarget)}`
            : 'Sin objetivos'}
        />
      </Box>

      <FundsGrid
        grid
        funds={funds}
        color={accent}
        onOpen={onOpen}
        onAdd={onAdd}
        onWithdraw={onWithdraw}
        onMenu={onMenu}
        onCreate={onCreate}
        initialFocusFundId={initialFocusFundId}
      />
    </PageContainer>
  );
};

export default SavingsDesktop;
