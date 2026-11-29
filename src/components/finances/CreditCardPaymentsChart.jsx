import React, { useMemo } from 'react';
import { Box, Typography, alpha } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import Chart from 'react-apexcharts';
import { formatAmount, formatAxisAmount, getMonthName } from '../../utils';
import { ChartCard, useSkipEnterOnMount } from '../../design-system';
import { useDeferredAfterPaint } from '../../hooks/useDeferredAfterPaint';
import { getPaymentTotal } from './creditCardsHelpers';

// Últimos N meses incluyendo el seleccionado, con el total pagado de TC de cada mes
// (el mismo valor que muestra el KPI "PAGADO").
const buildLastMonths = (year, month, payments, n = 6) => {
  const labels = [];
  const values = [];
  for (let i = n - 1; i >= 0; i--) {
    let m = month - i;
    let y = year;
    while (m <= 0) {
      m += 12;
      y -= 1;
    }
    labels.push(`${getMonthName(m).substring(0, 3)} ${String(y).slice(2)}`);
    const key = `${y}-${String(m).padStart(2, '0')}`;
    values.push(getPaymentTotal(payments?.[key]));
  }
  return { labels, values };
};

const CreditCardPaymentsChart = ({
  userData,
  selectedYear,
  selectedMonth,
  height = 230,
}) => {
  const theme = useTheme();
  const skipEnterOnMount = useSkipEnterOnMount();
  const accent = theme.palette.warning.main;
  const payments = userData?.creditCardPayments;

  const evolution = useMemo(() => {
    const data = buildLastMonths(selectedYear, selectedMonth, payments, 6);
    // Si el último mes todavía no tiene pago, no lo graficamos: el 0 final
    // hunde la línea y hace ver una caída que en realidad no ocurrió.
    while (data.values.length > 3 && data.values[data.values.length - 1] === 0) {
      data.values.pop();
      data.labels.pop();
    }
    return data;
  }, [selectedYear, selectedMonth, payments]);

  // El gráfico arranca la animación recién cuando la página ya se pintó. Si
  // recibe los datos nuevos en el mismo commit que el resto de la pantalla,
  // ApexCharts consume el tiempo de animación durante el render pesado y salta
  // al estado final (el "pop" que se ve al cambiar de mes).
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

  // Etiquetas dentro de la serie: al cambiar de mes solo cambia la data y
  // ApexCharts anima la transición en lugar de redibujar el gráfico.
  const series = useMemo(() => [{
    name: 'Pagado',
    data: displayedEvolution.values.map((value, index) => ({
      x: displayedEvolution.labels[index],
      y: value,
    })),
  }], [displayedEvolution]);

  return (
    <ChartCard>
      {hasData ? (
        <Chart
          options={options}
          series={series}
          type="area"
          height={height}
        />
      ) : (
        <Box sx={{ p: 4, textAlign: 'center' }}>
          <Typography variant="body2" color="text.secondary">
            Sin pagos de tarjeta en los últimos 6 meses.
          </Typography>
        </Box>
      )}
    </ChartCard>
  );
};

export default CreditCardPaymentsChart;
