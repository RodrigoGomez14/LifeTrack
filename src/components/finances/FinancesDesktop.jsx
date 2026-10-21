import React from 'react';
import {
  Box,
  Paper,
  Typography,
  Divider,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import TrendingDownIcon from '@mui/icons-material/TrendingDown';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import ArrowUpwardIcon from '@mui/icons-material/ArrowUpward';
import ArrowDownwardIcon from '@mui/icons-material/ArrowDownward';
import ReceiptLongOutlinedIcon from '@mui/icons-material/ReceiptLongOutlined';
import CalendarMonthOutlinedIcon from '@mui/icons-material/CalendarMonthOutlined';
import CompareArrowsIcon from '@mui/icons-material/CompareArrows';
import PaidOutlinedIcon from '@mui/icons-material/PaidOutlined';
import CategoryOutlinedIcon from '@mui/icons-material/CategoryOutlined';

import { PageContainer, KpiTile, InsightRow } from '../../design-system';
import { formatAmount, getMonthName } from '../../utils';
import FinancesTransactionsList from './FinancesTransactionsList';
import { FinancesEvolutionChart, FinancesCategoriesChart } from './FinancesCharts';
import { getMonthKpis } from './financesMetrics';

const FinancesDesktop = ({
  monthlyData,
  prevMonthlyData,
  monthlyTrendsData,
  dataType,
  selectedYear,
  selectedMonth,
  dollarRate,
  userData,
}) => {
  const theme = useTheme();
  const isExpense = dataType === 'expenses';
  const accent = isExpense ? theme.palette.error.main : theme.palette.success.main;

  const { total, totalUSD, txCount, avgPerDay, percentChange, days } = getMonthKpis({
    monthlyData,
    monthlyTrendsData,
    dataType,
    selectedYear,
    selectedMonth,
    dollarRate,
    userData,
  });

  const visibleTransactions = (monthlyData?.data || []).filter(
    (t) => !t.hiddenFromList && !t.excludeFromTotal && !t.isFutureTransaction
  );

  // Insight 1: mayor movimiento del mes.
  const biggest = visibleTransactions.reduce(
    (max, tx) => ((tx.amount || 0) > (max?.amount || 0) ? tx : max),
    null
  );

  // Insight 2: proyección de cierre (mes en curso) o días con movimientos.
  const daysInMonth = new Date(selectedYear, selectedMonth, 0).getDate();
  const now = new Date();
  const isCurrentMonth = selectedYear === now.getFullYear() && selectedMonth === now.getMonth() + 1;
  const elapsedDays = isCurrentMonth ? now.getDate() : daysInMonth;
  const projection = isCurrentMonth && total > 0
    ? (total / Math.max(1, elapsedDays)) * daysInMonth
    : null;
  const daysWithMovement = new Set(visibleTransactions.map((t) => t.date).filter(Boolean)).size;

  // Insight 3: categoría que más creció vs mes anterior (o la principal).
  const growth = (monthlyData?.sortedCategories || [])
    .map(([name, data]) => {
      const prev = prevMonthlyData?.categoryData?.[name]?.total || 0;
      return { name, delta: data.total - prev, hadPrev: prev > 0 };
    })
    .filter((g) => g.hadPrev && g.delta > 0)
    .sort((a, b) => b.delta - a.delta)[0];
  const topCategory = monthlyData?.sortedCategories?.[0];

  const changeColor = percentChange === null
    ? theme.palette.text.secondary
    : (percentChange >= 0 && isExpense) || (percentChange < 0 && !isExpense)
      ? theme.palette.error.main
      : theme.palette.success.main;

  const prevMonthName = getMonthName(selectedMonth === 1 ? 12 : selectedMonth - 1);

  const changeValue = percentChange === null ? (
    '—'
  ) : (
    <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5 }}>
      {percentChange >= 0
        ? <ArrowUpwardIcon sx={{ fontSize: 20 }} />
        : <ArrowDownwardIcon sx={{ fontSize: 20 }} />}
      {Math.abs(percentChange).toFixed(0)}%
    </Box>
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
          label={isExpense ? 'TOTAL GASTOS' : 'TOTAL INGRESOS'}
          value={formatAmount(total)}
          sub={`= ${formatAmount(totalUSD, true)}`}
          icon={isExpense
            ? <TrendingDownIcon sx={{ fontSize: 16, color: accent }} />
            : <TrendingUpIcon sx={{ fontSize: 16, color: accent }} />}
        />
        <KpiTile
          icon={<ReceiptLongOutlinedIcon sx={{ fontSize: 16, color: 'text.secondary' }} />}
          label="TRANSACCIONES"
          value={txCount}
          sub={`${isExpense ? 'gastos' : 'ingresos'} del mes`}
        />
        <KpiTile
          icon={<CalendarMonthOutlinedIcon sx={{ fontSize: 16, color: 'text.secondary' }} />}
          label="PROMEDIO / DÍA"
          value={formatAmount(avgPerDay)}
          sub={`sobre ${days} días`}
        />
        <KpiTile
          icon={<CompareArrowsIcon sx={{ fontSize: 16, color: 'text.secondary' }} />}
          label="VS MES ANTERIOR"
          value={changeValue}
          valueColor={changeColor}
          sub={`vs. ${prevMonthName}`}
        />
      </Box>

      {/* Lista + análisis */}
      <Box
        sx={{
          display: 'grid',
          alignItems: 'start',
          gap: 2,
          gridTemplateColumns: { md: '1fr', lg: 'minmax(0, 1.6fr) minmax(300px, 1fr)' },
        }}
      >
        <Box sx={{ order: { md: 2, lg: 1 } }}>
          <FinancesTransactionsList
            embedded
            userData={userData}
            dataType={dataType}
            selectedYear={selectedYear}
            selectedMonth={selectedMonth}
            dollarRate={dollarRate}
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
          <FinancesEvolutionChart
            dataType={dataType}
            selectedYear={selectedYear}
            selectedMonth={selectedMonth}
            monthlyTrendsData={monthlyTrendsData}
          />

          <FinancesCategoriesChart dataType={dataType} monthlyData={monthlyData} />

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
              icon={<PaidOutlinedIcon sx={{ fontSize: 18 }} />}
              label={`MAYOR ${isExpense ? 'GASTO' : 'INGRESO'}`}
              value={biggest ? formatAmount(biggest.amount) : '—'}
              sub={biggest ? (biggest.category || biggest.description || 'Sin categoría') : 'Sin movimientos'}
            />

            <Divider />

            <InsightRow
              accent={accent}
              icon={<TrendingUpIcon sx={{ fontSize: 18 }} />}
              label={isCurrentMonth ? 'PROYECCIÓN DE CIERRE' : 'DÍAS CON MOVIMIENTOS'}
              value={isCurrentMonth ? formatAmount(projection || 0) : daysWithMovement}
              sub={isCurrentMonth ? `según el ritmo de ${elapsedDays} días` : `de ${daysInMonth} días del mes`}
            />

            <Divider />

            <InsightRow
              accent={accent}
              icon={<CategoryOutlinedIcon sx={{ fontSize: 18 }} />}
              label={growth ? 'CATEGORÍA QUE MÁS CRECIÓ' : 'CATEGORÍA PRINCIPAL'}
              value={growth ? `+${formatAmount(growth.delta)}` : (topCategory ? formatAmount(topCategory[1].total) : '—')}
              sub={growth
                ? growth.name
                : (topCategory ? `${topCategory[0]} · ${Math.round(topCategory[1].percentage)}%` : 'Sin datos')}
            />
          </Paper>
        </Box>
      </Box>
    </PageContainer>
  );
};

export default FinancesDesktop;
