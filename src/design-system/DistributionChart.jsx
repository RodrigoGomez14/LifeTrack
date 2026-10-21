import React from 'react';
import { Box, Typography } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import Chart from 'react-apexcharts';
import { formatAmount } from '../utils';
import ChartCard from './ChartCard';

/**
 * Donut + leyenda para distribuir un total entre ítems.
 * `items`: [{ name, value, color }]
 */
const DistributionChart = ({
  items,
  caption = 'DISTRIBUCIÓN',
  title = 'Distribución',
  centerLabel = 'Total',
  emptyLabel = 'Sin datos.',
}) => {
  const theme = useTheme();
  const total = (items || []).reduce((sum, item) => sum + item.value, 0);

  const options = {
    chart: { toolbar: { show: false }, animations: { enabled: true } },
    labels: (items || []).map((item) => item.name),
    colors: (items || []).map((item) => item.color),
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
              label: centerLabel,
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
    <ChartCard caption={caption} title={title}>
      {items && items.length > 0 ? (
        <>
          <Chart options={options} series={items.map((item) => item.value)} type="donut" height={190} />
          <Box sx={{ px: 2.5, pb: 2, display: 'flex', flexDirection: 'column', gap: 0.75 }}>
            {items.map((item) => (
              <Box key={item.id || item.name} sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0 }}>
                <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: item.color, flexShrink: 0 }} />
                <Typography variant="caption" sx={{ flex: 1, minWidth: 0 }} noWrap>
                  {item.name}
                </Typography>
                <Typography variant="caption" sx={{ fontWeight: 700, whiteSpace: 'nowrap' }}>
                  {formatAmount(item.value)}
                </Typography>
              </Box>
            ))}
          </Box>
        </>
      ) : (
        <Box sx={{ p: 4, textAlign: 'center' }}>
          <Typography variant="body2" color="text.secondary">
            {emptyLabel}
          </Typography>
        </Box>
      )}
    </ChartCard>
  );
};

export default DistributionChart;
