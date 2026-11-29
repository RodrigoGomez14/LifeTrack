import React, { useMemo } from 'react';
import {
  Box,
  Paper,
  Typography,
  Divider,
  alpha,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import Chart from 'react-apexcharts';
import SwapHorizIcon from '@mui/icons-material/SwapHoriz';
import ArrowUpwardIcon from '@mui/icons-material/ArrowUpward';
import ArrowDownwardIcon from '@mui/icons-material/ArrowDownward';
import ReceiptLongOutlinedIcon from '@mui/icons-material/ReceiptLongOutlined';
import EventIcon from '@mui/icons-material/Event';
import PercentIcon from '@mui/icons-material/Percent';

import {
  PageContainer,
  KpiTile,
  InsightRow,
  ChartCard,
  DashedAddCard,
  AnimatedValue,
  useSkipEnterOnMount,
} from '../../design-system';
import {
  computeMonthData,
  formatARS,
  formatUSD,
  getExchangeStats,
  labelFromDate,
  MONTH_NAMES,
} from './exchangesHelpers';
import { formatAxisAmount } from '../../utils';
import ExchangesTransactionsList from './ExchangesTransactionsList';

const RateRow = ({ label, value, color }) => (
  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', py: 0.75 }}>
    <Typography variant="body2" color="text.secondary">
      {label}
    </Typography>
    <Typography variant="body2" sx={{ fontWeight: 700, color }}>
      {value}
    </Typography>
  </Box>
);

const ExchangesDesktop = ({
  monthData,
  userData,
  selectedYear,
  selectedMonth,
  expandedTxIdx,
  setExpandedTxIdx,
  onAdd,
}) => {
  const theme = useTheme();
  const skipEnterOnMount = useSkipEnterOnMount();
  const stats = getExchangeStats(monthData);
  const {
    transactions = [],
    dateGroups = [],
    totalCompras = 0,
    totalVentas = 0,
    netUSDCompras = 0,
    netUSDVentas = 0,
    netUSD = 0,
  } = stats;

  const now = new Date();
  const isCurrentMonth = selectedYear === now.getFullYear() && selectedMonth === now.getMonth() + 1;

  const accent = netUSD > 0
    ? theme.palette.info.main
    : netUSD < 0
      ? theme.palette.warning.main
      : theme.palette.primary.main;

  const netLabel = netUSD === 0
    ? formatUSD(0)
    : `${netUSD > 0 ? '+' : '−'}${formatUSD(Math.abs(netUSD))}`;

  const evolution = useMemo(() => {
    const labels = [];
    const compras = [];
    const ventas = [];

    for (let i = 5; i >= 0; i--) {
      let m = selectedMonth - i;
      let y = selectedYear;
      while (m <= 0) {
        m += 12;
        y -= 1;
      }
      const data = computeMonthData(userData, y, m);
      labels.push(`${MONTH_NAMES[m - 1].slice(0, 3)} ${String(y).slice(2)}`);
      compras.push(data.netUSDCompras);
      ventas.push(data.netUSDVentas);
    }

    return { labels, compras, ventas };
  }, [userData, selectedYear, selectedMonth]);

  const hasEvolution = [...evolution.compras, ...evolution.ventas].some((v) => v > 0);

  const chartOptions = useMemo(() => ({
    chart: { toolbar: { show: false }, animations: { enabled: !skipEnterOnMount, speed: 300 } },
    colors: [theme.palette.info.main, theme.palette.warning.main],
    plotOptions: { bar: { columnWidth: '45%', borderRadius: 6 } },
    dataLabels: { enabled: false },
    stroke: { show: true, width: 2, colors: ['transparent'] },
    xaxis: {
      categories: evolution.labels,
      labels: { style: { fontSize: '11px', colors: theme.palette.text.secondary } },
      axisBorder: { show: false },
      axisTicks: { show: false },
    },
    yaxis: {
      labels: {
        style: { fontSize: '10px', colors: theme.palette.text.secondary },
        formatter: (v) => formatAxisAmount(v, true),
      },
    },
    grid: {
      borderColor: alpha(theme.palette.text.secondary, 0.1),
      strokeDashArray: 4,
      yaxis: { lines: { show: true } },
      xaxis: { lines: { show: false } },
    },
    legend: {
      show: true,
      position: 'top',
      horizontalAlign: 'right',
      fontSize: '11px',
      markers: { radius: 4 },
    },
    tooltip: {
      theme: theme.palette.mode,
      y: { formatter: (v) => formatUSD(v) },
    },
  }), [evolution, theme, skipEnterOnMount]);

  const chartSeries = useMemo(() => [
    { name: 'Compras', data: evolution.compras },
    { name: 'Ventas', data: evolution.ventas },
  ], [evolution]);

  const biggest = transactions.reduce(
    (max, tx) => ((tx.amountUSD || 0) > (max?.amountUSD || 0) ? tx : max),
    null
  );

  const topDay = dateGroups
    .map((group) => ({
      date: group.date,
      totalARS: group.transactions.reduce((sum, tx) => sum + (tx.amountARS || tx.amount || 0), 0),
    }))
    .sort((a, b) => b.totalARS - a.totalARS)[0];

  const bestRate = transactions.reduce(
    (best, tx) => ((tx.rate || tx.valorUSD || 0) > (best?.rate || 0) ? { rate: tx.rate || tx.valorUSD || 0, tx } : best),
    null
  );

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
          label="FLUJO NETO USD"
          value={<AnimatedValue value={netLabel} />}
          valueColor={accent}
          sub={<AnimatedValue value={`Volumen ${formatARS(totalCompras + totalVentas)}`} />}
          icon={<SwapHorizIcon sx={{ fontSize: 16, color: accent }} />}
        />
        <KpiTile
          icon={<ArrowUpwardIcon sx={{ fontSize: 16, color: theme.palette.info.main }} />}
          label="COMPRAS"
          value={<AnimatedValue value={formatARS(totalCompras)} />}
          valueColor={theme.palette.info.main}
          sub={<AnimatedValue value={`${formatUSD(netUSDCompras)} comprados`} />}
        />
        <KpiTile
          icon={<ArrowDownwardIcon sx={{ fontSize: 16, color: theme.palette.warning.main }} />}
          label="VENTAS"
          value={<AnimatedValue value={formatARS(totalVentas)} />}
          valueColor={theme.palette.warning.main}
          sub={<AnimatedValue value={`${formatUSD(netUSDVentas)} vendidos`} />}
        />
        <KpiTile
          icon={<ReceiptLongOutlinedIcon sx={{ fontSize: 16, color: 'text.secondary' }} />}
          label="OPERACIONES"
          value={<AnimatedValue value={transactions.length} />}
          sub={<AnimatedValue value={transactions.length > 0 ? `TC prom. ${formatARS(stats.avgRate)}` : 'Sin operaciones'} />}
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
          {isCurrentMonth && (
            <DashedAddCard
              label="Nuevo exchange"
              desc={transactions.length === 0 ? 'Registrá tu primer exchange' : 'Comprá o vendé USD'}
              onClick={onAdd}
            />
          )}

          {transactions.length === 0 ? (
            <Paper variant="outlined" sx={{ borderRadius: 3, p: 4, textAlign: 'center' }}>
              <SwapHorizIcon sx={{ fontSize: 44, color: 'text.disabled', mb: 1.5 }} />
              <Typography variant="h6" sx={{ fontWeight: 700, mb: 0.5 }}>
                Sin exchanges este mes
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Tus compras y ventas de USD aparecerán acá
              </Typography>
            </Paper>
          ) : (
            <ExchangesTransactionsList
              embedded
              dateGroups={dateGroups}
              expandedTxIdx={expandedTxIdx}
              setExpandedTxIdx={setExpandedTxIdx}
            />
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
          <ChartCard caption="EVOLUCIÓN" title="Compras y ventas · 6 meses">
            {hasEvolution ? (
              <Chart options={chartOptions} series={chartSeries} type="bar" height={220} />
            ) : (
              <Box sx={{ p: 4, textAlign: 'center' }}>
                <Typography variant="body2" color="text.secondary">
                  Sin datos suficientes en los últimos 6 meses.
                </Typography>
              </Box>
            )}
          </ChartCard>

          <Paper variant="outlined" sx={{ borderRadius: 3, p: 2.5 }}>
            <Typography variant="caption" sx={{ fontWeight: 700, letterSpacing: 1, color: 'text.secondary' }}>
              TASAS
            </Typography>
            <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
              Promedios del mes
            </Typography>
            <Divider sx={{ my: 1.5 }} />

            <RateRow
              label="TC promedio compra"
              value={<AnimatedValue value={stats.avgCompraRate > 0 ? formatARS(stats.avgCompraRate) : '—'} align="right" />}
              color={theme.palette.info.main}
            />
            <RateRow
              label="TC promedio venta"
              value={<AnimatedValue value={stats.avgVentaRate > 0 ? formatARS(stats.avgVentaRate) : '—'} align="right" />}
              color={theme.palette.warning.main}
            />
            <RateRow
              label="Spread"
              value={<AnimatedValue value={stats.avgCompraRate > 0 && stats.avgVentaRate > 0 ? formatARS(stats.spread) : '—'} align="right" />}
              color={stats.spread >= 0 ? theme.palette.success.main : theme.palette.error.main}
            />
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
              icon={<SwapHorizIcon sx={{ fontSize: 18 }} />}
              label="MAYOR OPERACIÓN"
              value={<AnimatedValue value={biggest ? formatUSD(biggest.amountUSD || 0) : '—'} align="right" />}
              sub={<AnimatedValue value={biggest
                ? `${biggest.operationType === 'Compra' ? 'Compra' : 'Venta'} · ${labelFromDate(biggest.date)}`
                : 'Sin movimientos'} />}
            />

            <Divider />

            <InsightRow
              accent={accent}
              icon={<EventIcon sx={{ fontSize: 18 }} />}
              label="DÍA DE MAYOR VOLUMEN"
              value={<AnimatedValue value={topDay ? formatARS(topDay.totalARS) : '—'} align="right" />}
              sub={<AnimatedValue value={topDay ? labelFromDate(topDay.date) : 'Sin movimientos'} />}
            />

            <Divider />

            <InsightRow
              accent={accent}
              icon={<PercentIcon sx={{ fontSize: 18 }} />}
              label="TC MÁXIMO DEL MES"
              value={<AnimatedValue value={bestRate ? formatARS(bestRate.rate) : '—'} align="right" />}
              sub={<AnimatedValue value={bestRate
                ? `${bestRate.tx.operationType === 'Compra' ? 'Compra' : 'Venta'} · ${labelFromDate(bestRate.tx.date)}`
                : 'Sin movimientos'} />}
            />
          </Paper>
        </Box>
      </Box>
    </PageContainer>
  );
};

export default ExchangesDesktop;
