import React, { useMemo } from 'react';
import { Box, Typography, alpha } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import Chart from 'react-apexcharts';
import { formatAmount, getMonthName } from '../../utils';
import { ChartCard } from '../../design-system';
import { getCategoryColor } from './financesHelpers';

// Helper: últimos N meses incluyendo el seleccionado, retorna labels cortos + valores
const buildLastNMonths = (year, month, monthlyTrendsData, dataType, n = 6) => {
  const labels = [];
  const values = [];
  const arr = (dataType === 'expenses' ? monthlyTrendsData?.expenses : monthlyTrendsData?.incomes) || [];

  for (let i = n - 1; i >= 0; i--) {
    let m = month - i;
    let y = year;
    while (m <= 0) {
      m += 12;
      y -= 1;
    }
    labels.push(`${getMonthName(m).substring(0, 3)} ${String(y).slice(2)}`);
    values.push(y === year ? arr[m - 1] || 0 : 0);
  }
  return { labels, values };
};

export const FinancesEvolutionChart = ({
  dataType,
  selectedYear,
  selectedMonth,
  monthlyTrendsData,
}) => {
  const theme = useTheme();
  const isExpense = dataType === 'expenses';
  const accent = isExpense ? theme.palette.error.main : theme.palette.success.main;

  const evolution = useMemo(
    () => buildLastNMonths(selectedYear, selectedMonth, monthlyTrendsData, dataType, 6),
    [selectedYear, selectedMonth, monthlyTrendsData, dataType]
  );

  const hasData = evolution.values.some((v) => v > 0);

  const options = {
    chart: { toolbar: { show: false }, zoom: { enabled: false }, animations: { enabled: true, speed: 300 } },
    stroke: { curve: 'smooth', width: 3, colors: [accent] },
    fill: {
      type: 'gradient',
      gradient: {
        shadeIntensity: 0.8,
        opacityFrom: 0.4,
        opacityTo: 0.02,
        stops: [0, 100],
      },
    },
    dataLabels: { enabled: false },
    markers: {
      size: 0,
      colors: [accent],
      strokeColors: theme.palette.background.paper,
      strokeWidth: 2,
      hover: { size: 6 },
    },
    xaxis: {
      categories: evolution.labels,
      labels: { style: { fontSize: '11px', colors: theme.palette.text.secondary } },
      axisBorder: { show: false },
      axisTicks: { show: false },
    },
    yaxis: {
      labels: {
        style: { fontSize: '10px', colors: theme.palette.text.secondary },
        formatter: (v) => (v >= 1000 ? `$${Math.round(v / 1000)}k` : `$${Math.round(v)}`),
      },
    },
    grid: {
      borderColor: alpha(theme.palette.text.secondary, 0.1),
      strokeDashArray: 4,
      yaxis: { lines: { show: true } },
      xaxis: { lines: { show: false } },
    },
    tooltip: {
      theme: theme.palette.mode,
      y: { formatter: (v) => `${formatAmount(v)}` },
    },
    colors: [accent],
  };

  const series = [{ name: isExpense ? 'Gastos' : 'Ingresos', data: evolution.values }];

  return (
    <ChartCard caption="EVOLUCIÓN" title="Últimos 6 meses">
      {hasData ? (
        <Chart options={options} series={series} type="area" height={190} />
      ) : (
        <Box sx={{ p: 4, textAlign: 'center' }}>
          <Typography variant="body2" color="text.secondary">
            Sin datos suficientes en los últimos 6 meses.
          </Typography>
        </Box>
      )}
    </ChartCard>
  );
};

export const FinancesCategoriesChart = ({ dataType, monthlyData }) => {
  const theme = useTheme();
  const isExpense = dataType === 'expenses';

  const categories = useMemo(() => {
    const sorted = monthlyData?.sortedCategories || [];
    const top = sorted.slice(0, 5).map(([name, data]) => ({
      name,
      value: data.total,
      color: getCategoryColor(name, theme, dataType),
    }));
    const rest = sorted.slice(5).reduce((sum, [, data]) => sum + data.total, 0);
    if (rest > 0) top.push({ name: 'Otras', value: rest, color: theme.palette.grey[600] });
    return top;
  }, [monthlyData, theme, dataType]);

  const total = categories.reduce((sum, c) => sum + c.value, 0);

  const options = {
    chart: { toolbar: { show: false }, animations: { enabled: true } },
    labels: categories.map((c) => c.name),
    colors: categories.map((c) => c.color),
    stroke: { width: 2, colors: [theme.palette.background.paper] },
    dataLabels: { enabled: false },
    legend: { show: false },
    tooltip: {
      theme: theme.palette.mode,
      y: { formatter: (v) => formatAmount(v) },
    },
    plotOptions: {
      pie: {
        donut: {
          size: '68%',
          labels: {
            show: true,
            name: {
              show: true,
              fontSize: '11px',
              color: theme.palette.text.secondary,
              offsetY: 4,
            },
            value: {
              show: true,
              fontSize: '20px',
              fontWeight: 800,
              color: theme.palette.text.primary,
              formatter: (v) => formatAmount(Number(v)),
            },
            total: {
              show: true,
              label: isExpense ? 'Gastos' : 'Ingresos',
              fontSize: '11px',
              color: theme.palette.text.secondary,
              formatter: () => formatAmount(total),
            },
          },
        },
      },
    },
  };

  return (
    <ChartCard caption="POR CATEGORÍAS" title="Top del mes">
      {categories.length > 0 ? (
        <>
          <Chart options={options} series={categories.map((c) => c.value)} type="donut" height={190} />
          <Box sx={{ px: 2.5, pb: 2, display: 'flex', flexDirection: 'column', gap: 0.75 }}>
            {categories.map((c) => (
              <Box key={c.name} sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0 }}>
                <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: c.color, flexShrink: 0 }} />
                <Typography variant="caption" sx={{ flex: 1, minWidth: 0 }} noWrap>
                  {c.name}
                </Typography>
                <Typography variant="caption" sx={{ fontWeight: 700, whiteSpace: 'nowrap' }}>
                  {formatAmount(c.value)}
                </Typography>
              </Box>
            ))}
          </Box>
        </>
      ) : (
        <Box sx={{ p: 4, textAlign: 'center' }}>
          <Typography variant="body2" color="text.secondary">
            Sin categorías este mes.
          </Typography>
        </Box>
      )}
    </ChartCard>
  );
};

export default FinancesEvolutionChart;
