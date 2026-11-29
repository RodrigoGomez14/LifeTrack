import React from 'react';
import {
  Box,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import TrendingDownIcon from '@mui/icons-material/TrendingDown';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import ArrowUpwardIcon from '@mui/icons-material/ArrowUpward';
import ArrowDownwardIcon from '@mui/icons-material/ArrowDownward';
import ReceiptLongOutlinedIcon from '@mui/icons-material/ReceiptLongOutlined';
import CalendarMonthOutlinedIcon from '@mui/icons-material/CalendarMonthOutlined';
import CompareArrowsIcon from '@mui/icons-material/CompareArrows';

import { PageContainer, KpiTile, AnimatedValue } from '../../design-system';
import { APPBAR_SPACE, MONTH_NAV_SPACE } from '../../design-system/layoutTokens';
import { formatAmount, getMonthName } from '../../utils';
import FinancesTransactionsList from './FinancesTransactionsList';
import { FinancesEvolutionChart, FinancesCategoriesChart } from './FinancesCharts';
import { getMonthKpis } from './financesMetrics';

const FinancesDesktop = ({
  monthlyData,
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

  const changeColor = percentChange === null
    ? theme.palette.text.secondary
    : (percentChange >= 0 && isExpense) || (percentChange < 0 && !isExpense)
      ? theme.palette.error.main
      : theme.palette.success.main;

  const prevMonthName = getMonthName(selectedMonth === 1 ? 12 : selectedMonth - 1);

  const changeValue = percentChange === null ? (
    <AnimatedValue value="—" />
  ) : (
    <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5 }}>
      {percentChange >= 0
        ? <ArrowUpwardIcon sx={{ fontSize: 20 }} />
        : <ArrowDownwardIcon sx={{ fontSize: 20 }} />}
      <AnimatedValue value={`${Math.abs(percentChange).toFixed(0)}%`} />
    </Box>
  );

  return (
    <PageContainer
      wide
      sx={{
        display: 'flex',
        flexDirection: 'column',
        height: { md: 'auto', lg: `calc(100dvh - ${APPBAR_SPACE.sm} - ${MONTH_NAV_SPACE})` },
        overflow: { md: 'visible', lg: 'hidden' },
        pb: { md: 8, lg: 2 },
      }}
    >
      {/* KPIs del mes */}
      <Box
        sx={{
          flexShrink: 0,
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
          value={<AnimatedValue value={formatAmount(total)} />}
          sub={<AnimatedValue value={`= ${formatAmount(totalUSD, true)}`} />}
          icon={isExpense
            ? <TrendingDownIcon sx={{ fontSize: 16, color: accent }} />
            : <TrendingUpIcon sx={{ fontSize: 16, color: accent }} />}
        />
        <KpiTile
          icon={<ReceiptLongOutlinedIcon sx={{ fontSize: 16, color: 'text.secondary' }} />}
          label="TRANSACCIONES"
          value={<AnimatedValue value={txCount} />}
        />
        <KpiTile
          icon={<CalendarMonthOutlinedIcon sx={{ fontSize: 16, color: 'text.secondary' }} />}
          label="PROMEDIO / DÍA"
          value={<AnimatedValue value={formatAmount(avgPerDay)} />}
          sub={<AnimatedValue value={`sobre ${days} días`} />}
        />
        <KpiTile
          icon={<CompareArrowsIcon sx={{ fontSize: 16, color: 'text.secondary' }} />}
          label="VS MES ANTERIOR"
          value={changeValue}
          valueColor={changeColor}
          sub={<AnimatedValue value={`vs. ${prevMonthName}`} />}
        />
      </Box>

      {/* Lista + análisis (la columna derecha queda fija) */}
      <Box
        sx={{
          flex: 1,
          minHeight: 0,
          display: 'grid',
          alignItems: { md: 'start', lg: 'stretch' },
          gap: 2,
          gridTemplateColumns: { md: '1fr', lg: 'minmax(0, 1.6fr) minmax(300px, 1fr)' },
        }}
      >
        <Box
          sx={{
            order: { md: 2, lg: 1 },
            minHeight: 0,
            overflowY: { md: 'visible', lg: 'auto' },
            pr: { lg: 0.5 },
          }}
        >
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
            gap: 1.5,
            minHeight: 0,
            alignSelf: { md: 'start', lg: 'stretch' },
            overflowY: { md: 'visible', lg: 'auto' },
            pr: { lg: 0.5 },
          }}
        >
          <FinancesEvolutionChart
            dataType={dataType}
            selectedYear={selectedYear}
            selectedMonth={selectedMonth}
            monthlyTrendsData={monthlyTrendsData}
            height={215}
          />

          <FinancesCategoriesChart dataType={dataType} monthlyData={monthlyData} height={215} />
        </Box>
      </Box>
    </PageContainer>
  );
};

export default FinancesDesktop;
