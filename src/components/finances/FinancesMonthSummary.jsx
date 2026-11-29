import React from 'react';
import {
  Box,
  Typography,
  Card,
  Stack,
  Divider,
  Avatar,
  LinearProgress,
  alpha,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import TrendingDownIcon from '@mui/icons-material/TrendingDown';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import ArrowUpwardIcon from '@mui/icons-material/ArrowUpward';
import ArrowDownwardIcon from '@mui/icons-material/ArrowDownward';
import { formatAmount, getMonthName } from '../../utils';
import { getCategoryIcon } from './financesHelpers';
import { getMonthKpis } from './financesMetrics';
import { AnimatedItem, AnimatedValue, useRouteSkipEnter } from '../../design-system';

const FinancesMonthSummary = ({
  monthlyData,
  monthlyTrendsData,
  dataType,
  selectedYear,
  selectedMonth,
  dollarRate,
  userData,
}) => {
  const theme = useTheme();
  // En cambios de mes/tab/filtro no animamos ni valores ni barras: el único
  // texto que cruza es el mes/año de `MonthNav`.
  const skipTransition = useRouteSkipEnter();
  const isExpense = dataType === 'expenses';
  const accent = isExpense ? theme.palette.error.main : theme.palette.success.main;
  const accentDark = isExpense ? theme.palette.error.dark : theme.palette.success.dark;

  // Datos todavía no calculados (useEffect no corrió aún)
  if (!monthlyData) return null;

  const { total, totalUSD, txCount, avgPerDay, percentChange, topCategories } = getMonthKpis({
    monthlyData,
    monthlyTrendsData,
    dataType,
    selectedYear,
    selectedMonth,
    dollarRate,
    userData,
  });

  // Estado vacío
  if (total === 0) {
    return (
      <AnimatedItem>
        <Card
          elevation={0}
          sx={{
            mx: 2,
            mt: 1.5,
            mb: 3,
            borderRadius: 4,
            p: { xs: 3, sm: 4 },
            textAlign: 'center',
            border: `1px dashed ${theme.palette.divider}`,
          }}
        >
          <Avatar
            sx={{
              bgcolor: alpha(accent, 0.12),
              color: accent,
              width: 64,
              height: 64,
              mx: 'auto',
              mb: 2,
            }}
          >
            {isExpense ? <TrendingDownIcon /> : <TrendingUpIcon />}
          </Avatar>
          <Typography variant="h6" sx={{ fontWeight: 700, mb: 0.5 }}>
            Sin {isExpense ? 'gastos' : 'ingresos'} este mes
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {getMonthName(selectedMonth)} {selectedYear} aún no tiene registros.
          </Typography>
        </Card>
      </AnimatedItem>
    );
  }

  return (
    <AnimatedItem>
    <Card
      elevation={0}
      sx={{
        mx: 2,
        mt: 1.5,
        mb: 3,
        borderRadius: 4,
        overflow: 'hidden',
        background: `linear-gradient(160deg, ${alpha(accent, 0.08)} 0%, ${alpha(accent, 0.02)} 100%)`,
        border: `1px solid ${alpha(accent, 0.15)}`,
      }}
    >
      {/* Monto principal */}
      <Box sx={{ p: 3, textAlign: 'center' }}>
        <Typography
          variant="h2"
          sx={{
            fontWeight: 800,
            color: accentDark,
            letterSpacing: -1,
            fontSize: { xs: '2.15rem', sm: '3rem' },
          }}
        >
          <AnimatedValue value={formatAmount(total)} align="center" />
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
          <AnimatedValue value={`= ${formatAmount(totalUSD, true)}`} align="center" />

        </Typography>
      </Box>

      <Divider sx={{ borderColor: alpha(accent, 0.15) }} />

      {/* 3 métricas */}
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr 1fr',
          py: 2,
          px: 1,
        }}
      >
        <Box sx={{ textAlign: 'center', px: 1 }}>
          <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, letterSpacing: 0.5, fontSize: { xs: 11, md: 11 } }}>
            TRANSACCIONES
          </Typography>
          <Typography variant="h6" sx={{ fontWeight: 700, mt: 0.25 }}>
            <AnimatedValue value={txCount} align="center" />
          </Typography>
        </Box>
        <Box sx={{ textAlign: 'center', px: 1, borderLeft: `1px solid ${alpha(accent, 0.15)}`, borderRight: `1px solid ${alpha(accent, 0.15)}` }}>
          <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, letterSpacing: 0.5, fontSize: { xs: 11, md: 11 } }}>
            PROMEDIO/DÍA
          </Typography>
          <Typography variant="body1" sx={{ fontWeight: 700, mt: 0.25 }}>
            <AnimatedValue value={formatAmount(avgPerDay)} align="center" />
          </Typography>
        </Box>
        <Box sx={{ textAlign: 'center', px: 1 }}>
          <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, letterSpacing: 0.5, fontSize: { xs: 11, md: 11 } }}>
            VS MES ANT.
          </Typography>
          {percentChange === null ? (
            <Typography variant="body1" sx={{ fontWeight: 700, mt: 0.25, color: 'text.secondary' }}>
              —
            </Typography>
          ) : (
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 0.25, mt: 0.25 }}>
              {percentChange >= 0 ? (
                <ArrowUpwardIcon sx={{ fontSize: 14, color: percentChange >= 0 && isExpense ? theme.palette.error.main : theme.palette.success.main }} />
              ) : (
                <ArrowDownwardIcon sx={{ fontSize: 14, color: !isExpense ? theme.palette.error.main : theme.palette.success.main }} />
              )}
              <Typography
                variant="body1"
                sx={{
                  fontWeight: 700,
                  color:
                    (percentChange >= 0 && isExpense) || (percentChange < 0 && !isExpense)
                      ? theme.palette.error.main
                      : theme.palette.success.main,
                }}
              >
                <AnimatedValue value={`${Math.abs(percentChange).toFixed(0)}%`} align="center" />
              </Typography>
            </Box>
          )}
        </Box>
      </Box>

      <Divider sx={{ borderColor: alpha(accent, 0.15) }} />

      {/* Top 3 categorías */}
      <Box sx={{ p: 2.5 }}>
        <Typography variant="caption" sx={{ fontWeight: 700, letterSpacing: 1, color: 'text.secondary', display: 'block', mb: 1.5 }}>
          TOP CATEGORÍAS
        </Typography>
        <Stack spacing={1.75}>
          {topCategories.map(([catName, catData]) => (
            <Box key={catName}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.5 }}>
                  <Avatar
                    sx={{
                      bgcolor: alpha(accent, 0.15),
                      color: accent,
                      width: 28,
                      height: 28,
                    }}
                  >
                    {getCategoryIcon(catName)}
                  </Avatar>
                  <Typography variant="body2" sx={{ flex: 1, fontWeight: 600 }} noWrap>
                    {catName}
                  </Typography>
                  <Typography variant="body2" sx={{ fontWeight: 700, color: accentDark, whiteSpace: 'nowrap' }}>
                    <AnimatedValue value={formatAmount(catData.total)} align="right" />
                  </Typography>
                </Box>
                <LinearProgress
                  variant="determinate"
                  value={Math.min(100, catData.percentage)}
                  sx={{
                    height: 6,
                    borderRadius: 999,
                    bgcolor: alpha(accent, 0.1),
                    '& .MuiLinearProgress-bar': {
                      bgcolor: accent,
                      borderRadius: 999,
                      transition: skipTransition ? 'none' : undefined,
                    },
                  }}
                />
              </Box>
            ))}
        </Stack>


      </Box>
    </Card>
    </AnimatedItem>
  );
};

export default FinancesMonthSummary;
