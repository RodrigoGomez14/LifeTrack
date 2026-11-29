import React from 'react';
import {
  Box,
  Paper,
  Typography,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import SavingsIcon from '@mui/icons-material/Savings';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import TrendingDownIcon from '@mui/icons-material/TrendingDown';
import FlagIcon from '@mui/icons-material/Flag';
import SwapHorizIcon from '@mui/icons-material/SwapHoriz';

import {
  PageContainer,
  KpiTile,
  AnimatedValue,
  ActionTile,
} from '../../design-system';
import {
  formatFundAmount,
  getFundProgress,
} from './savingsHelpers';
import FundEvolutionChart from './FundEvolutionChart';
import FundTransactionsList from './FundTransactionsList';

const FundHistoryDesktop = ({
  fund,
  monthStats,
  chartLabels,
  chartData,
  transactions,
  groupsByDate,
  onAdd,
  onWithdraw,
  color,
}) => {
  const theme = useTheme();
  const accent = color || theme.palette.secondary.main;

  const balance = fund.balance || 0;
  const target = fund.target || 0;
  const pct = getFundProgress(fund);

  return (
    <PageContainer wide>
      {/* KPIs del mes */}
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
          label="SALDO DEL FONDO"
          value={<AnimatedValue value={formatFundAmount(balance)} />}
          sub={<AnimatedValue value={target > 0 ? `de ${formatFundAmount(target)}` : 'Sin objetivo'} />}
          icon={<SavingsIcon sx={{ fontSize: 16, color: accent }} />}
        />
        <KpiTile
          icon={<TrendingUpIcon sx={{ fontSize: 16, color: theme.palette.success.main }} />}
          label="DEPÓSITOS DEL MES"
          value={<AnimatedValue value={formatFundAmount(monthStats.totalDeposits)} />}
          valueColor={theme.palette.success.main}
          sub={<AnimatedValue value={monthStats.depositCount > 0
            ? `${monthStats.depositCount} ${monthStats.depositCount === 1 ? 'depósito' : 'depósitos'}`
            : 'Sin depósitos'} />}
        />
        <KpiTile
          icon={<TrendingDownIcon sx={{ fontSize: 16, color: theme.palette.error.main }} />}
          label="RETIROS DEL MES"
          value={<AnimatedValue value={formatFundAmount(monthStats.totalWithdrawals)} />}
          valueColor={theme.palette.error.main}
          sub={<AnimatedValue value={monthStats.withdrawalCount > 0
            ? `${monthStats.withdrawalCount} ${monthStats.withdrawalCount === 1 ? 'retiro' : 'retiros'}`
            : 'Sin retiros'} />}
        />
        <KpiTile
          icon={<FlagIcon sx={{ fontSize: 16, color: 'text.secondary' }} />}
          label="OBJETIVO"
          value={<AnimatedValue value={target > 0 ? `${Math.round(pct)}%` : '—'} />}
          sub={<AnimatedValue value={target > 0
            ? (pct >= 100 ? 'Objetivo alcanzado' : `Faltan ${formatFundAmount(target - balance)}`)
            : 'Sin objetivo'} />}
        />
      </Box>

      {/* Movimientos + análisis */}
      <Box
        sx={{
          display: 'grid',
          alignItems: 'start',
          gap: 2,
          gridTemplateColumns: { md: '1fr', lg: 'minmax(0, 1.6fr) minmax(300px, 1fr)' },
        }}
      >
        <Box sx={{ order: { md: 2, lg: 1 } }}>
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
              gap: 1.5,
              mb: 2,
            }}
          >
            <ActionTile
              icon={<TrendingUpIcon />}
              label="Agregar"
              color="#43a047"
              onClick={onAdd}
            />
            <ActionTile
              icon={<TrendingDownIcon />}
              label="Retirar"
              color="#e53935"
              onClick={onWithdraw}
              disabled={balance <= 0}
            />
          </Box>

          {transactions.length > 0 ? (
            <FundTransactionsList groupsByDate={groupsByDate} color={accent} />
          ) : (
            <Paper variant="outlined" sx={{ borderRadius: 3, p: 4, textAlign: 'center' }}>
              <SwapHorizIcon sx={{ fontSize: 44, color: 'text.disabled', mb: 1.5 }} />
              <Typography variant="body2" color="text.secondary">
                Sin movimientos este mes
              </Typography>
            </Paper>
          )}
        </Box>

        <Box
          sx={{
            order: { md: 1, lg: 2 },
            display: 'flex',
            flexDirection: 'column',
            gap: 2,
            alignSelf: 'start',
            position: { lg: 'sticky' },
            top: { lg: '80px' },
          }}
        >
          <FundEvolutionChart chartLabels={chartLabels} chartData={chartData} color={accent} />
        </Box>
      </Box>
    </PageContainer>
  );
};

export default FundHistoryDesktop;
