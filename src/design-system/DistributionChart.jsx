import React from 'react';
import { Box, Typography, alpha } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import Chart from 'react-apexcharts';
import { formatAmount, formatAxisAmount } from '../utils';
import ChartCard from './ChartCard';
import { useSkipEnterOnMount } from './AnimatedCard';

/**
 * Distribución de un total entre ítems.
 * `items`: [{ name, value, color }]
 *
 * `variant="donut"` (default) muestra la torta con el total al centro.
 * `variant="bars"` muestra barras verticales ordenadas de mayor a menor.
 */
const DistributionChart = ({
  items,
  caption,
  title = 'Distribución',
  emptyLabel = 'Sin datos.',
  height = 190,
  showLegend = true,
  variant = 'donut',
}) => {
  const theme = useTheme();
  const skipEnterOnMount = useSkipEnterOnMount();
  const isBars = variant === 'bars';
  const data = isBars
    ? [...(items || [])].sort((a, b) => (b.value || 0) - (a.value || 0))
    : (items || []);
  const total = data.reduce((sum, item) => sum + item.value, 0);
  const axisColor = theme.palette.text.secondary;
  const shortAmount = (value) => formatAxisAmount(value);

  const donutOptions = {
    chart: { toolbar: { show: false }, animations: { enabled: !skipEnterOnMount } },
    labels: data.map((item) => item.name),
    colors: data.map((item) => item.color),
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
            // Solo el monto en el centro: sin nombre ni subtítulo.
            name: { show: false },
            value: {
              show: true,
              fontSize: '20px',
              fontWeight: 800,
              color: theme.palette.text.primary,
              offsetY: 8,
              formatter: (v) => formatAmount(Number(v)),
            },
            total: {
              show: true,
              formatter: () => formatAmount(total),
            },
          },
        },
      },
    },
  };

  const barsOptions = {
    chart: { toolbar: { show: false }, animations: { enabled: !skipEnterOnMount } },
    colors: data.map((item) => item.color),
    plotOptions: {
      bar: {
        horizontal: true,
        barHeight: '55%',
        borderRadius: 6,
        borderRadiusApplication: 'end',
        distributed: true,
      },
    },
    dataLabels: { enabled: false },
    legend: { show: false },
    stroke: { show: false },
    fill: { opacity: 1 },
    xaxis: {
      categories: data.map((item) => item.name),
      labels: {
        style: { fontSize: '10px', colors: axisColor },
        formatter: shortAmount,
      },
      axisBorder: { show: false },
      axisTicks: { show: false },
    },
    yaxis: {
      labels: {
        maxWidth: 110,
        style: { fontSize: '11px', colors: axisColor },
      },
    },
    grid: {
      borderColor: alpha(axisColor, 0.1),
      strokeDashArray: 4,
      xaxis: { lines: { show: true } },
      yaxis: { lines: { show: false } },
    },
    tooltip: {
      theme: theme.palette.mode,
      y: { formatter: (v) => formatAmount(v) },
    },
  };

  return (
    <ChartCard
      caption={caption}
      title={title}
      sx={{ display: 'flex', flexDirection: 'column' }}
    >
      {data.length > 0 ? (
        <>
          <Chart
            options={isBars ? barsOptions : donutOptions}
            series={isBars ? [{ name: 'Total', data: data.map((item) => item.value) }] : data.map((item) => item.value)}
            type={isBars ? 'bar' : 'donut'}
            height={height}
          />
          {!isBars && showLegend && (
            <Box sx={{ px: 2.5, pb: 2, pt: 1, display: 'flex', flexDirection: 'column', gap: 0.75 }}>
              {data.map((item) => (
                <Box key={item.id || item.name} sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0 }}>
                  <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: item.color, flexShrink: 0 }} />
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography variant="caption" sx={{ display: 'block' }} noWrap>
                      {item.name}
                    </Typography>
                    {item.detail && (
                      <Typography
                        variant="caption"
                        color="text.secondary"
                        sx={{ display: 'block', fontSize: '10px', lineHeight: 1.2 }}
                        noWrap
                      >
                        {item.detail}
                      </Typography>
                    )}
                  </Box>
                  <Typography variant="caption" sx={{ fontWeight: 700, whiteSpace: 'nowrap' }}>
                    {item.displayValue || formatAmount(item.value)}
                  </Typography>
                </Box>
              ))}
            </Box>
          )}
        </>
      ) : (
        <Box sx={{ p: 4, textAlign: 'center', flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <Typography variant="body2" color="text.secondary">
            {emptyLabel}
          </Typography>
        </Box>
      )}
    </ChartCard>
  );
};

export default DistributionChart;
