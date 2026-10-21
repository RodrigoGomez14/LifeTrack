import React from 'react';
import { Box, Typography } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import ReactApexChart from 'react-apexcharts';
import { ChartCard } from '../../design-system';
import { formatFundAmount } from './savingsHelpers';

const FundEvolutionChart = ({ chartLabels, chartData, color }) => {
  const theme = useTheme();

  const options = {
    chart: {
      type: 'line',
      toolbar: { show: false },
      fontFamily: theme.typography.fontFamily,
      background: 'transparent',
    },
    dataLabels: { enabled: false },
    stroke: { curve: 'smooth', width: 3 },
    markers: { size: 4, strokeWidth: 2, strokeColors: theme.palette.background.paper },
    xaxis: {
      categories: chartLabels,
      labels: { style: { colors: theme.palette.text.secondary, fontSize: '11px' } },
      axisBorder: { show: false },
      axisTicks: { show: false },
    },
    yaxis: {
      labels: {
        formatter: (v) => formatFundAmount(v),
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
  };

  return (
    <ChartCard caption="EVOLUCIÓN" title="Saldo del fondo">
      {chartLabels.length > 0 ? (
        <ReactApexChart options={options} series={[{ name: 'Balance', data: chartData }]} type="line" height={220} />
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
