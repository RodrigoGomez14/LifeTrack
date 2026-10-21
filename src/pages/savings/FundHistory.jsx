import React, { useState, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Box, Typography, Card, CardContent, Avatar, alpha,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import TrendingDownIcon from '@mui/icons-material/TrendingDown';
import SwapHorizIcon from '@mui/icons-material/SwapHoriz';
import Layout from '../../components/layout/Layout';
import MonthNav from '../../components/shared/MonthNav';
import { useStore } from '../../store';
import { AnimatedGroup, AnimatedItem, PageContainer } from '../../design-system';
import {
  formatFundAmount,
  getFundChartData,
  getFundMonthStats,
  getFundTransactions,
  groupFundTransactionsByDate,
} from '../../components/savings/savingsHelpers';
import FundEvolutionChart from '../../components/savings/FundEvolutionChart';
import FundTransactionsList from '../../components/savings/FundTransactionsList';
import FundHistoryDesktop from '../../components/savings/FundHistoryDesktop';
import { useIsDesktop } from '../../hooks/useIsDesktop';

const FundHistory = () => {
  const theme = useTheme();
  const { fundId } = useParams();
  const navigate = useNavigate();
  const isDesktop = useIsDesktop();
  const { userData } = useStore();

  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth() + 1);

  const fund = userData?.savingsFunds?.[fundId];
  const COLOR = theme.palette.secondary.main;

  const monthStats = useMemo(
    () => getFundMonthStats(fund, selectedYear, selectedMonth),
    [fund, selectedYear, selectedMonth]
  );

  const { chartLabels, chartData } = useMemo(
    () => getFundChartData(fund, selectedYear, selectedMonth),
    [fund, selectedYear, selectedMonth]
  );

  const transactions = useMemo(
    () => getFundTransactions(fund, selectedYear, selectedMonth),
    [fund, selectedYear, selectedMonth]
  );

  const groupsByDate = useMemo(
    () => groupFundTransactionsByDate(transactions),
    [transactions]
  );

  const disabledNext = selectedYear === new Date().getFullYear() && selectedMonth >= new Date().getMonth() + 1;

  const cardSx = {
    borderRadius: 3, border: `1px solid ${alpha(COLOR, 0.2)}`,
    bgcolor: alpha(COLOR, 0.04), overflow: 'hidden',
  };

  if (!fund) {
    return (
      <Layout title="Historial del Fondo" showBack onBack={() => navigate('/ahorros')}>
        <PageContainer>
          <Card elevation={0} sx={{ borderRadius: 3, p: 4, textAlign: 'center', border: `1px dashed ${alpha(COLOR, 0.2)}`, bgcolor: alpha(COLOR, 0.04) }}>
            <Avatar sx={{ bgcolor: alpha(COLOR, 0.12), color: COLOR, width: 56, height: 56, mx: 'auto', mb: 1.5 }}>
              <SwapHorizIcon fontSize="medium" />
            </Avatar>
            <Typography variant="h6" sx={{ fontWeight: 700, mb: 0.5 }}>Fondo no encontrado</Typography>
            <Typography variant="body2" color="text.secondary">
              El fondo que buscas no existe o ha sido eliminado.
            </Typography>
          </Card>
        </PageContainer>
      </Layout>
    );
  }

  return (
    <Layout title={`Historial - ${fund.name}`} showBack onBack={() => navigate('/ahorros')}>
      <MonthNav year={selectedYear} month={selectedMonth} onYearChange={setSelectedYear} onMonthChange={setSelectedMonth} disabledNext={disabledNext} />

      {isDesktop ? (
        <FundHistoryDesktop
          fund={fund}
          monthStats={monthStats}
          chartLabels={chartLabels}
          chartData={chartData}
          transactions={transactions}
          groupsByDate={groupsByDate}
          onAdd={() => navigate(`/agregarFondos/${fundId}`)}
          onWithdraw={() => navigate(`/retirarFondos/${fundId}`)}
          color={COLOR}
        />
      ) : (
        <PageContainer>
          <AnimatedGroup sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {/* Fund header */}
            <AnimatedItem>
              <Card elevation={0} sx={cardSx}>
                <CardContent sx={{ textAlign: 'center', py: 2.5, '&:last-child': { pb: 2.5 } }}>
                  <Box sx={{ display: 'flex', justifyContent: 'center', gap: 1, mb: 0.5 }}>
                    <Typography variant="body1" sx={{ fontWeight: 700 }}>{fund.name}</Typography>
                  </Box>
                  <Typography variant="h4" sx={{ fontWeight: 800, letterSpacing: -1, color: COLOR }}>
                    {formatFundAmount(fund.balance || 0)}
                  </Typography>
                  {fund.target > 0 && (
                    <Typography variant="caption" color="text.secondary">
                      de {formatFundAmount(fund.target)}
                    </Typography>
                  )}
                </CardContent>
              </Card>
            </AnimatedItem>

            {/* Stat cards */}
            <AnimatedGroup sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 1.5 }}>
              <AnimatedItem>
                <Card elevation={0} sx={{ borderRadius: 3, border: `1px solid ${alpha(theme.palette.success.main, 0.25)}`, bgcolor: alpha(theme.palette.success.main, 0.06), textAlign: 'center', py: 1.5 }}>
                  <TrendingUpIcon sx={{ fontSize: 18, color: theme.palette.success.main, mb: 0.25 }} />
                  <Typography variant="caption" color="text.secondary">Depósitos</Typography>
                  <Typography variant="body2" sx={{ fontWeight: 700, mt: 0.25, color: theme.palette.success.main }}>{formatFundAmount(monthStats.totalDeposits)}</Typography>
                </Card>
              </AnimatedItem>
              <AnimatedItem>
                <Card elevation={0} sx={{ borderRadius: 3, border: `1px solid ${alpha(theme.palette.error.main, 0.25)}`, bgcolor: alpha(theme.palette.error.main, 0.06), textAlign: 'center', py: 1.5 }}>
                  <TrendingDownIcon sx={{ fontSize: 18, color: theme.palette.error.main, mb: 0.25 }} />
                  <Typography variant="caption" color="text.secondary">Retiros</Typography>
                  <Typography variant="body2" sx={{ fontWeight: 700, mt: 0.25, color: theme.palette.error.main }}>{formatFundAmount(monthStats.totalWithdrawals)}</Typography>
                </Card>
              </AnimatedItem>
            </AnimatedGroup>

            {/* Acciones */}
            <AnimatedItem>
              <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 1.5 }}>
                <Box onClick={() => navigate(`/agregarFondos/${fundId}`)} sx={{ borderRadius: 2, border: `1px dashed ${alpha(theme.palette.success.main, 0.35)}`, bgcolor: alpha(theme.palette.success.main, 0.05), py: 2.5, px: 1, textAlign: 'center', cursor: 'pointer', transition: '0.15s', '&:hover': { bgcolor: alpha(theme.palette.success.main, 0.1) } }}>
                  <Typography variant="h4" sx={{ mb: 0.3, color: theme.palette.success.main }}>+</Typography>
                  <Typography variant="body2" fontWeight={600}>Agregar</Typography>
                  <Typography variant="caption" color="text.secondary" display="block">Depositar en {fund.name}</Typography>
                </Box>
                <Box onClick={() => navigate(`/retirarFondos/${fundId}`)} sx={{ borderRadius: 2, border: `1px dashed ${alpha(theme.palette.error.main, 0.35)}`, bgcolor: alpha(theme.palette.error.main, 0.05), py: 2.5, px: 1, textAlign: 'center', cursor: 'pointer', transition: '0.15s', '&:hover': { bgcolor: alpha(theme.palette.error.main, 0.1) } }}>
                  <Typography variant="h4" sx={{ mb: 0.3, color: theme.palette.error.main }}>+</Typography>
                  <Typography variant="body2" fontWeight={600}>Retirar</Typography>
                  <Typography variant="caption" color="text.secondary" display="block">Extraer de {fund.name}</Typography>
                </Box>
              </Box>
            </AnimatedItem>

            {/* Chart */}
            <AnimatedItem>
              <FundEvolutionChart chartLabels={chartLabels} chartData={chartData} color={COLOR} />
            </AnimatedItem>

            {/* Transactions */}
            {transactions.length > 0 ? (
              <FundTransactionsList groupsByDate={groupsByDate} color={COLOR} />
            ) : (
              <AnimatedItem>
                <Card elevation={0} sx={{ borderRadius: 3, p: 4, textAlign: 'center', border: `1px dashed ${theme.palette.divider}` }}>
                  <Avatar sx={{ bgcolor: alpha(theme.palette.primary.main, 0.1), color: 'primary.main', width: 56, height: 56, mx: 'auto', mb: 1.5 }}>
                    <SwapHorizIcon fontSize="medium" />
                  </Avatar>
                  <Typography variant="body2" color="text.secondary">Sin movimientos este mes</Typography>
                </Card>
              </AnimatedItem>
            )}
          </AnimatedGroup>
        </PageContainer>
      )}
    </Layout>
  );
};

export default FundHistory;
