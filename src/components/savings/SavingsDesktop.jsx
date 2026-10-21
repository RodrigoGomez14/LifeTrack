import React from 'react';
import {
  Box,
  Paper,
  Typography,
  Divider,
  LinearProgress,
  alpha,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import SavingsIcon from '@mui/icons-material/Savings';
import AttachMoneyIcon from '@mui/icons-material/AttachMoney';
import MonetizationOnIcon from '@mui/icons-material/MonetizationOn';
import FlagIcon from '@mui/icons-material/Flag';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';

import {
  PageContainer,
  KpiTile,
  InsightRow,
  DistributionChart,
} from '../../design-system';
import { formatAmount } from '../../utils';
import FundsGrid from './FundsGrid';
import { getFundProgress, getMonthFundTotals } from './savingsHelpers';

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
}) => {
  const theme = useTheme();
  const accent = theme.palette.secondary.main;

  const formatUSD = (n) =>
    `USD ${(n || 0).toLocaleString('es-AR', { maximumFractionDigits: 0 })}`;

  const totalTarget = funds.reduce((sum, fund) => sum + (fund.target || 0), 0);
  const goalPct = totalTarget > 0 ? Math.min(100, (totalFunds / totalTarget) * 100) : 0;

  const fundColors = [
    theme.palette.secondary.main,
    theme.palette.info.main,
    theme.palette.warning.main,
    theme.palette.success.main,
    theme.palette.primary.main,
    theme.palette.error.main,
  ];

  const distribution = funds
    .filter((fund) => (fund.balance || 0) > 0)
    .map((fund, index) => ({
      id: fund.id,
      name: fund.name,
      value: fund.balance || 0,
      color: fundColors[index % fundColors.length],
    }));

  const fundsWithTarget = funds
    .filter((fund) => (fund.target || 0) > 0)
    .map((fund) => ({ ...fund, pct: getFundProgress(fund) }))
    .sort((a, b) => b.pct - a.pct);

  const biggest = funds.reduce(
    (max, fund) => ((fund.balance || 0) > (max?.balance || 0) ? fund : max),
    null
  );
  const closest = fundsWithTarget[0];

  const now = new Date();
  const monthStats = getMonthFundTotals(funds, now.getFullYear(), now.getMonth() + 1);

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

      {/* Fondos + análisis */}
      <Box
        sx={{
          display: 'grid',
          alignItems: 'start',
          gap: 2,
          gridTemplateColumns: { md: '1fr', lg: 'minmax(0, 1.6fr) minmax(300px, 1fr)' },
        }}
      >
        <Box sx={{ order: { md: 2, lg: 1 } }}>
          <FundsGrid
            grid
            funds={funds}
            color={accent}
            onOpen={onOpen}
            onAdd={onAdd}
            onWithdraw={onWithdraw}
            onMenu={onMenu}
            onCreate={onCreate}
          />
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
          <DistributionChart
            items={distribution}
            caption="DISTRIBUCIÓN"
            title="Saldo por fondo"
            centerLabel="Fondos"
            emptyLabel="Sin saldos en fondos."
          />

          <Paper variant="outlined" sx={{ borderRadius: 3, p: 2.5 }}>
            <Typography variant="caption" sx={{ fontWeight: 700, letterSpacing: 1, color: 'text.secondary' }}>
              OBJETIVOS
            </Typography>
            <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
              Progreso por fondo
            </Typography>
            <Divider sx={{ my: 1.5 }} />

            {fundsWithTarget.length === 0 ? (
              <Typography variant="body2" color="text.secondary">
                Ningún fondo tiene objetivo definido.
              </Typography>
            ) : (
              fundsWithTarget.map((fund) => (
                <Box key={fund.id} sx={{ py: 1 }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 1, mb: 0.5 }}>
                    <Typography variant="body2" sx={{ fontWeight: 600 }} noWrap>
                      {fund.name}
                    </Typography>
                    <Typography variant="caption" color="text.secondary" sx={{ whiteSpace: 'nowrap' }}>
                      {Math.round(fund.pct)}%
                    </Typography>
                  </Box>
                  <LinearProgress
                    variant="determinate"
                    value={fund.pct}
                    sx={{
                      height: 6,
                      borderRadius: 999,
                      bgcolor: alpha(accent, 0.12),
                      '& .MuiLinearProgress-bar': { bgcolor: accent },
                    }}
                  />
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>
                    {formatAmount(fund.balance || 0)} de {formatAmount(fund.target)}
                  </Typography>
                </Box>
              ))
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
              icon={<SavingsIcon sx={{ fontSize: 18 }} />}
              label="FONDO CON MAYOR SALDO"
              value={biggest ? formatAmount(biggest.balance || 0) : '—'}
              sub={biggest ? biggest.name : 'Sin fondos'}
            />

            <Divider />

            <InsightRow
              accent={accent}
              icon={<FlagIcon sx={{ fontSize: 18 }} />}
              label="MÁS CERCA DEL OBJETIVO"
              value={closest ? `${Math.round(closest.pct)}%` : '—'}
              sub={closest ? closest.name : 'Sin objetivos'}
            />

            <Divider />

            <InsightRow
              accent={accent}
              icon={<TrendingUpIcon sx={{ fontSize: 18 }} />}
              label="APORTES DEL MES"
              value={formatAmount(monthStats.deposits)}
              sub={monthStats.withdrawals > 0
                ? `Retiros ${formatAmount(monthStats.withdrawals)}`
                : 'Sin retiros'}
            />
          </Paper>
        </Box>
      </Box>
    </PageContainer>
  );
};

export default SavingsDesktop;
