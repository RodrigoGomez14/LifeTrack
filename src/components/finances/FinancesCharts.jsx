import React, { useMemo } from 'react';
import { Box, Typography, alpha } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import Chart from 'react-apexcharts';
import { formatAmount, formatAxisAmount, getMonthName } from '../../utils';
import { ChartCard, DistributionChart, useSkipEnterOnMount } from '../../design-system';
import { useDeferredAfterPaint } from '../../hooks/useDeferredAfterPaint';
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
  height = 190,
}) => {
  const theme = useTheme();
  const skipEnterOnMount = useSkipEnterOnMount();
  const isExpense = dataType === 'expenses';
  const accent = isExpense ? theme.palette.error.main : theme.palette.success.main;

  const evolution = useMemo(
    () => buildLastNMonths(selectedYear, selectedMonth, monthlyTrendsData, dataType, 6),
    [selectedYear, selectedMonth, monthlyTrendsData, dataType]
  );

  // Ver comentario en CreditCardPaymentsChart: la serie nueva se entrega
  // después de que la página se pintó para que ApexCharts no consuma el tiempo
  // de animación durante el render pesado del cambio de mes.
  const displayedEvolution = useDeferredAfterPaint(evolution);
  const hasData = displayedEvolution.values.some((v) => v > 0);

  const options = useMemo(() => ({
    chart: {
      toolbar: { show: false },
      zoom: { enabled: false },
      animations: {
        enabled: !skipEnterOnMount,
        speed: 300,
        dynamicAnimation: { enabled: !skipEnterOnMount, speed: 300 },
      },
    },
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
      labels: { style: { fontSize: '11px', colors: theme.palette.text.secondary } },
      axisBorder: { show: false },
      axisTicks: { show: false },
      // El tooltip propio del eje X se dibuja debajo del gráfico y queda
      // cortado por la card. La fecha ya aparece en el tooltip principal.
      tooltip: { enabled: false },
    },
    yaxis: {
      labels: {
        style: { fontSize: '10px', colors: theme.palette.text.secondary },
        formatter: (v) => formatAxisAmount(v),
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
  }), [accent, theme, skipEnterOnMount]);

  // Las etiquetas viajan dentro de la serie para que, al cambiar de mes, solo
  // se actualicen los datos y ApexCharts pueda animar la transición (en vez de
  // rehacer el gráfico completo y producir un "pop").
  const series = useMemo(() => [{
    name: isExpense ? 'Gastos' : 'Ingresos',
    data: displayedEvolution.values.map((value, index) => ({
      x: displayedEvolution.labels[index],
      y: value,
    })),
  }], [displayedEvolution, isExpense]);

  return (
    <ChartCard>
      {hasData ? (
        <Chart options={options} series={series} type="area" height={height} />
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

export const FinancesCategoriesChart = ({ dataType, monthlyData, height = 230 }) => {
  const theme = useTheme();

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

  return (
    <DistributionChart
      items={categories}
      title={null}
      emptyLabel="Sin categorías este mes."
      height={height}
      variant="bars"
      showLegend={false}
    />
  );
};

export default FinancesEvolutionChart;
