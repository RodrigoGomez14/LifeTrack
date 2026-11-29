import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation, useParams, useNavigate } from 'react-router-dom';
import { isSafeInternalPath, paths } from '../../navigation/paths';
import { backNavigationState } from '../../navigation/backNavigation';
import { isTypingTarget, isWizardOpen } from '../../utils/keyboard';
import {
  Box, Typography, Card, CardContent, Avatar, alpha,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import TrendingDownIcon from '@mui/icons-material/TrendingDown';
import SwapHorizIcon from '@mui/icons-material/SwapHoriz';
import Layout from '../../components/layout/Layout';
import MonthNav from '../../components/shared/MonthNav';
import { useUserDataSlices } from '../../hooks/useUserDataSlices';
import { AnimatedGroup, AnimatedItem, AnimatedValue, PageContainer, StatTile, ActionTile } from '../../design-system';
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
  const location = useLocation();
  const isDesktop = useIsDesktop();
  const userData = useUserDataSlices('savingsFunds');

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

  // Esc o la tecla de borrar (Backspace en Mac, Delete en Windows/Linux)
  // vuelven a /ahorros con la misma lógica que el botón atrás del AppBar:
  // usa `state.from` si se entró desde la lista y cae en /ahorros si se entró
  // por deep link. `focusFundId` devuelve el foco al fondo de origen.
  const goBackToSavings = useCallback(() => {
    const from = isSafeInternalPath(location.state?.from)
      ? location.state.from
      : paths.savings;
    navigate(from, {
      state: { ...backNavigationState(), focusFundId: fundId },
    });
  }, [fundId, location.state, navigate]);

  useEffect(() => {
    const onKeyDown = (event) => {
      if (!['Escape', 'Backspace', 'Delete'].includes(event.key) || event.defaultPrevented) return;
      if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
      // La página queda montada detrás de un wizard: el teclado pertenece al
      // wizard (Esc retrocede un paso y Delete/Backspace borran en sus campos).
      if (isWizardOpen()) return;
      if (location.pathname !== paths.fund(fundId)) return;
      if (isTypingTarget(document.activeElement)) return;
      // Los overlays de la página manejan su propio Esc.
      if (document.activeElement?.closest?.(
        '.MuiPickersPopper-root, .MuiPopover-root, .MuiModal-root, .swal2-container, '
        + '[role="dialog"], [role="menu"], [role="listbox"]'
      )) return;

      event.preventDefault();
      goBackToSavings();
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [fundId, goBackToSavings, location.pathname]);

  const cardSx = {
    borderRadius: 3, border: `1px solid ${alpha(COLOR, 0.2)}`,
    bgcolor: alpha(COLOR, 0.04), overflow: 'hidden',
  };

  if (!fund) {
    return (
      <Layout>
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
    <Layout title={`Historial - ${fund.name}`} onBack={goBackToSavings}>
      <MonthNav year={selectedYear} month={selectedMonth} onYearChange={setSelectedYear} onMonthChange={setSelectedMonth} onJump={(m, y) => { setSelectedMonth(m); setSelectedYear(y); }} disabledNext={disabledNext} animateLabel />

      {isDesktop ? (
        <FundHistoryDesktop
          fund={fund}
          monthStats={monthStats}
          chartLabels={chartLabels}
          chartData={chartData}
          transactions={transactions}
          groupsByDate={groupsByDate}
          onAdd={() => navigate(paths.fundAdd(fundId))}
          onWithdraw={() => navigate(paths.fundWithdraw(fundId))}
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
                    <AnimatedValue value={formatFundAmount(fund.balance || 0)} align="center" />
                  </Typography>
                  {fund.target > 0 && (
                    <Typography variant="caption" color="text.secondary">
                      de <AnimatedValue value={formatFundAmount(fund.target)} />
                    </Typography>
                  )}
                </CardContent>
              </Card>
            </AnimatedItem>

            {/* Stat cards */}
            <AnimatedGroup sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 1.25 }}>
              <AnimatedItem>
                <StatTile
                  icon={<TrendingUpIcon />}
                  label="Depósitos"
                  value={formatFundAmount(monthStats.totalDeposits)}
                  color="success"
                  sub="Este mes"
                />
              </AnimatedItem>
              <AnimatedItem>
                <StatTile
                  icon={<TrendingDownIcon />}
                  label="Retiros"
                  value={formatFundAmount(monthStats.totalWithdrawals)}
                  color="error"
                  sub="Este mes"
                />
              </AnimatedItem>
            </AnimatedGroup>

            {/* Acciones */}
            <AnimatedItem>
              <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 1.25 }}>
                <ActionTile
                  icon={<TrendingUpIcon />}
                  label="Agregar"
                  color="#43a047"
                  onClick={() => navigate(paths.fundAdd(fundId))}
                />
                <ActionTile
                  icon={<TrendingDownIcon />}
                  label="Retirar"
                  color="#e53935"
                  onClick={() => navigate(paths.fundWithdraw(fundId))}
                />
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
