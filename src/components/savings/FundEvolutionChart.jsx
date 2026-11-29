import React, { useMemo } from 'react';
import { Box, Typography } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import ReactApexChart from 'react-apexcharts';
import { ChartCard, useSkipEnterOnMount } from '../../design-system';
import { useDeferredAfterPaint } from '../../hooks/useDeferredAfterPaint';
import { formatAxisAmount } from '../../utils';
import { formatFundAmount } from './savingsHelpers';

const FundEvolutionChart = ({ chartLabels, chartData, color }) => {
  const theme = useTheme();
  const skipEnterOnMount = useSkipEnterOnMount();

  // Unificamos etiquetas + valores en un solo snapshot memoizado para
  // diferirlos juntos. Si la serie se actualiza antes que el resto de la
  // página, ApexCharts arranca su animación con el tiempo ya consumido y el
  // gráfico salta al resultado final al cambiar de mes.
  const snapshot = useMemo(
    () => ({ labels: chartLabels, data: chartData }),
    [chartLabels, chartData]
  );
  const displayed = useDeferredAfterPaint(snapshot);

  const options = useMemo(() => ({
    chart: {
      type: 'line',
      toolbar: { show: false },
      fontFamily: theme.typography.fontFamily,
      background: 'transparent',
      animations: { enabled: !skipEnterOnMount },
    },
    dataLabels: { enabled: false },
    stroke: { curve: 'smooth', width: 3 },
    markers: { size: 4, strokeWidth: 2, strokeColors: theme.palette.background.paper },
    xaxis: {
      // Sin guía de fechas en el eje: con pocos o muchos movimientos cambia
      // la cantidad de labels y el gráfico parece otro. La fecha se consulta
      // en el tooltip, igual que en el gráfico de /planta.
      labels: { show: false },
      axisBorder: { show: false },
      axisTicks: { show: false },
    },
    yaxis: {
      labels: {
        // "$10k" en vez de "$10.0k": el eje usa el formato compacto común.
        formatter: (v) => formatAxisAmount(v),
        style: { colors: theme.palette.text.secondary },
      },
    },
    tooltip: {
      y: { formatter: (v) => formatFundAmount(v) },
      theme: theme.palette.mode === 'dark' ? 'dark' : 'light',
    },
    grid: {
      borderColor: theme.palette.divider,
      strokeDashArray: 3,
      padding: { left: 0, right: 0 },
    },
    colors: [color],
  }), [theme, color, skipEnterOnMount]);

  // Las etiquetas viajan dentro de la serie (en vez de xaxis.categories) para
  // que al cambiar de mes solo cambie la data: así ApexCharts anima la
  // transición en lugar de rehacer el gráfico completo.
  const series = useMemo(() => [{
    name: 'Balance',
    data: displayed.data.map((value, index) => ({ x: displayed.labels[index], y: value })),
  }], [displayed]);

  return (
    <ChartCard caption="EVOLUCIÓN" title="Saldo del fondo">
      {displayed.labels.length > 0 ? (
        <ReactApexChart options={options} series={series} type="line" height={220} />
      ) : (
        <Box sx={{ p: 4, textAlign: 'center' }}>
          <Typography variant="body2" color="text.secondary">
            Sin movimientos este mes.
          </Typography>
        </Box>
      )}
    </ChartCard>
  );
};

export default FundEvolutionChart;
