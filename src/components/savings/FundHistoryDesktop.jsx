import React from 'react';
import {
  Box,
  Paper,
  Typography,
  Divider,
  Button,
  LinearProgress,
  alpha,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import SavingsIcon from '@mui/icons-material/Savings';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import TrendingDownIcon from '@mui/icons-material/TrendingDown';
import FlagIcon from '@mui/icons-material/Flag';
import SwapHorizIcon from '@mui/icons-material/SwapHoriz';

import { PageContainer, KpiTile, InsightRow } from '../../design-system';
import {
  formatFundAmount,
  formatFundDate,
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
  const net = monthStats.totalDeposits - monthStats.totalWithdrawals;

  const largestDeposit = transactions
    .filter((tx) => tx.type === 'deposit')
    .reduce((max, tx) => ((tx.amount || 0) > (max?.amount || 0) ? tx : max), null);

  const largestWithdrawal = transactions
    .filter((tx) => tx.type !== 'deposit')
    .reduce((max, tx) => ((tx.amount || 0) > (max?.amount || 0) ? tx : max), null);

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
          value={formatFundAmount(balance)}
          sub={target > 0 ? `de ${formatFundAmount(target)}` : 'Sin objetivo'}
          icon={<SavingsIcon sx={{ fontSize: 16, color: accent }} />}
        />
        <KpiTile
          icon={<TrendingUpIcon sx={{ fontSize: 16, color: theme.palette.success.main }} />}
          label="DEPÓSITOS DEL MES"
          value={formatFundAmount(monthStats.totalDeposits)}
          valueColor={theme.palette.success.main}
          sub={monthStats.depositCount > 0
            ? `${monthStats.depositCount} ${monthStats.depositCount === 1 ? 'depósito' : 'depósitos'}`
            : 'Sin depósitos'}
        />
        <KpiTile
          icon={<TrendingDownIcon sx={{ fontSize: 16, color: theme.palette.error.main }} />}
          label="RETIROS DEL MES"
          value={formatFundAmount(monthStats.totalWithdrawals)}
          valueColor={theme.palette.error.main}
          sub={monthStats.withdrawalCount > 0
            ? `${monthStats.withdrawalCount} ${monthStats.withdrawalCount === 1 ? 'retiro' : 'retiros'}`
            : 'Sin retiros'}
        />
        <KpiTile
          icon={<FlagIcon sx={{ fontSize: 16, color: 'text.secondary' }} />}
          label="OBJETIVO"
          value={target > 0 ? `${Math.round(pct)}%` : '—'}
          sub={target > 0
            ? (pct >= 100 ? 'Objetivo alcanzado' : `Faltan ${formatFundAmount(target - balance)}`)
            : 'Sin objetivo'}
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
          <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1.5, mb: 2 }}>
            <Button
              variant="contained"
              startIcon={<TrendingUpIcon />}
              onClick={onAdd}
              sx={{
                borderRadius: 2,
                py: 1.25,
                textTransform: 'none',
                fontWeight: 700,
                bgcolor: theme.palette.success.main,
                '&:hover': { bgcolor: theme.palette.success.dark },
              }}
            >
              Agregar
            </Button>
            <Button
              variant="contained"
              startIcon={<TrendingDownIcon />}
              disabled={balance <= 0}
              onClick={onWithdraw}
              sx={{
                borderRadius: 2,
                py: 1.25,
                textTransform: 'none',
                fontWeight: 700,
                bgcolor: theme.palette.error.main,
                '&:hover': { bgcolor: theme.palette.error.dark },
              }}
            >
              Retirar
            </Button>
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

          <Paper variant="outlined" sx={{ borderRadius: 3, p: 2.5 }}>
            <Typography variant="caption" sx={{ fontWeight: 700, letterSpacing: 1, color: 'text.secondary' }}>
              OBJETIVO
            </Typography>
            <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
              Progreso del fondo
            </Typography>
            <Divider sx={{ my: 1.5 }} />

            {target > 0 ? (
              <>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
                  <Typography variant="body2" color="text.secondary">Acumulado</Typography>
                  <Typography variant="body2" sx={{ fontWeight: 700, color: accent }}>
                    {Math.round(pct)}%
                  </Typography>
                </Box>
                <LinearProgress
                  variant="determinate"
                  value={pct}
                  sx={{
                    height: 8,
                    borderRadius: 999,
                    bgcolor: alpha(accent, 0.12),
                    '& .MuiLinearProgress-bar': { bgcolor: accent },
                  }}
                />
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.75 }}>
                  {formatFundAmount(balance)} de {formatFundAmount(target)}
                </Typography>
                <Typography variant="body2" sx={{ fontWeight: 600, mt: 1.5 }}>
                  {pct >= 100 ? 'Objetivo alcanzado' : `Faltan ${formatFundAmount(target - balance)}`}
                </Typography>
              </>
            ) : (
              <Typography variant="body2" color="text.secondary">
                Sin objetivo definido.
              </Typography>
            )}
          </Paper>

          <Paper variant="outlined" sx={{ borderRadius: 3, p: 2.5 }}>
            <Typography variant="caption" sx={{ fontWeight: 700, letterSpacing: 1, color: 'text.secondary' }}>
              INSIGHTS
            </Typography>
            <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
              Lo que conviene mirar
            </Typography>
            <Divider sx={{ my: 1.5 }} />

            <InsightRow
              accent={accent}
              icon={<TrendingUpIcon sx={{ fontSize: 18 }} />}
              label="MAYOR DEPÓSITO"
              value={largestDeposit ? formatFundAmount(largestDeposit.amount || 0) : '—'}
              sub={largestDeposit ? formatFundDate(largestDeposit.date) : 'Sin depósitos'}
            />

            <Divider />

            <InsightRow
              accent={accent}
              icon={<TrendingDownIcon sx={{ fontSize: 18 }} />}
              label="MAYOR RETIRO"
              value={largestWithdrawal ? formatFundAmount(largestWithdrawal.amount || 0) : '—'}
              sub={largestWithdrawal ? formatFundDate(largestWithdrawal.date) : 'Sin retiros'}
            />

            <Divider />

            <InsightRow
              accent={accent}
              icon={<SavingsIcon sx={{ fontSize: 18 }} />}
              label="NETO DEL MES"
              value={`${net > 0 ? '+' : net < 0 ? '−' : ''}${formatFundAmount(Math.abs(net))}`}
              valueColor={net >= 0 ? theme.palette.success.main : theme.palette.error.main}
              sub={`${monthStats.count} ${monthStats.count === 1 ? 'movimiento' : 'movimientos'}`}
            />
          </Paper>
        </Box>
      </Box>
    </PageContainer>
  );
};

export default FundHistoryDesktop;
