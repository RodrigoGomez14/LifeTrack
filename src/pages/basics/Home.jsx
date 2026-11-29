import React, { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Box, CircularProgress, Typography } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { useNavigate } from 'react-router-dom';
import CreditCardOutlinedIcon from '@mui/icons-material/CreditCardOutlined';
import SavingsOutlinedIcon from '@mui/icons-material/SavingsOutlined';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import TrendingDownIcon from '@mui/icons-material/TrendingDown';
import Layout from '../../components/layout/Layout';
import { useStore } from '../../store';
import { useUserDataSlices } from '../../hooks/useUserDataSlices';
import { useFinanceYears } from '../../hooks/useFinanceYears';
import { useAuth } from '../../hooks/useAuth';
import { formatAmount } from '../../utils';
import { getMonthTotals } from '../../domain/finances/aggregate';
import { getCardClosingDates, filterAndSortBillingPeriodTransactions, getCardMonthDates, getDaysUntilDate } from '../../components/finances/creditCardsHelpers';
import { PageContainer, KpiTile, BrandLoader, SectionLabel } from '../../design-system';
import BirthdayOverlay from '../../components/home/BirthdayOverlay';
import QuickActions from '../../components/home/QuickActions';
import {
  buildFlowMonths,
  buildCategoryComparison,
  buildSavingsEvolution,
  buildSavingsArsTrace,
  buildFutureCardCommitments,
  buildFundsFlow,
} from '../../components/home/homeChartData';
import { loadSlice } from '../../services/userDataSubscriptions';

// ApexCharts es pesado y los gráficos están below the fold: se cargan en un
// chunk aparte para no bloquear el primer render del dashboard.
const HomeChartsSection = lazy(() => import('../../components/home/HomeCharts'));

const ChartFallback = () => (
  <Box
    sx={{
      gridColumn: '1 / -1',
      minHeight: 230,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
    }}
  >
    <CircularProgress size={24} />
  </Box>
);

// Los gráficos viven debajo del fold. Recién pedimos el chunk de ApexCharts
// y las slices extra (fondos y pagos de tarjeta) cuando el bloque está por
// entrar en viewport. Así Home no bloquea el primer render por gráficos que
// el usuario puede no llegar a ver.
const LazyHomeCharts = ({ data }) => {
  const [visible, setVisible] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (visible) return undefined;

    const node = ref.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return undefined;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: '200px' }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [visible]);

  useEffect(() => {
    if (!visible) return;
    loadSlice('savingsFunds');
    loadSlice('creditCardPayments');
  }, [visible]);

  return (
    <Box ref={ref}>
      {visible ? (
        <Suspense fallback={<ChartFallback />}>
          <HomeChartsSection data={data} />
        </Suspense>
      ) : (
        <ChartFallback />
      )}
    </Box>
  );
};

const MONTHS = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
];
const DAYS = [
  'Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado',
];

// ── Helper: datos de tarjetas para un mes específico ──────────────────────
const computeCardsData = (cardsObj, year, month, monthKey, dollarRate) => {
  const cardIds = Object.keys(cardsObj).filter((k) => k !== 'transactions');
  if (cardIds.length === 0) return { cards: [], totalPendiente: 0, showPayButton: false };

  const cards = cardIds.map((cardId) => {
    const card = cardsObj[cardId];
    const { prevClosingDate, currentClosingDate } = getCardClosingDates(card, year, month);
    const transactions = filterAndSortBillingPeriodTransactions(
      cardsObj.transactions?.[cardId] || {},
      prevClosingDate,
      currentClosingDate
    );
    const totalARS = transactions.reduce((sum, t) => sum + (t.amount || 0), 0);
    const totalNativeUSD = transactions.reduce((sum, t) =>
      t.currency === 'USD' ? sum + (t.amountUSD || 0) : sum, 0
    );
    const rate = dollarRate?.venta || 1;
    const total = totalARS + totalNativeUSD * rate;
    const paid = !!card.payments?.[monthKey];

    // Fechas del período desde la fuente única (mismo criterio que /tarjetas).
    const cardDates = getCardMonthDates(card, year, month);

    return {
      id: cardId, name: card.name || 'Sin nombre', cardType: card.cardType,
      lastFourDigits: card.lastFourDigits, total, totalNativeUSD, paid,
      closingDay: cardDates.closingDay, closingMonth: cardDates.closingMonth,
      dueDay: cardDates.dueDay, dueMonth: cardDates.dueMonth,
      dates: {
        closingLabel: cardDates.closingLabelShort,
        dueLabel: cardDates.dueLabelShort,
        closingDate: cardDates.closingDate,
        dueDate: cardDates.dueDate,
      },
    };
  });

  const totalPendiente = cards.reduce((sum, c) => sum + (c.paid ? 0 : c.total), 0);
  const todayDay = new Date().getDate();
  const isPastClosing = cards.some((c) => c.total > 0 && todayDay >= c.closingDay);
  const showPayButton = totalPendiente > 0 && isPastClosing;

  return { cards, totalPendiente, showPayButton };
};

const Home = () => {
  const userData = useUserDataSlices(
    'finances',
    'savings',
    'creditCards',
    'savingsFunds',
    'creditCardPayments',
    'config'
  );
  const dollarRate = useStore((s) => s.dollarRate);
  const { user } = useAuth();
  const navigate = useNavigate();
  const theme = useTheme();

  const displayName = user?.displayName || '';
  const birthday = userData?.config?.birthday;

  const todayDDMM = useMemo(() => {
    const d = new Date();
    return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
  }, []);
  const isBirthday = birthday === todayDDMM;
  const alreadySeen = sessionStorage.getItem('bdaySeen') === todayDDMM;

  const currentDate = useMemo(() => new Date(), []);
  const currentYear = currentDate.getFullYear();
  const currentMonth = currentDate.getMonth() + 1;
  const today = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }, []);

  // El dashboard mira 6 meses: si está a principio de año necesita también
  // el año anterior. App ya carga estos años al iniciar sesión.
  useFinanceYears(currentYear, currentYear - 1);

  // ── Snapshot: toda la data derivada, computada UNA sola vez ──────────
  const snapshot = useMemo(() => {
    if (!userData?.finances || !userData?.savings) return null;

    const incomeMonth = userData.finances.incomes?.[currentYear]?.months?.[currentMonth];
    const expenseMonth = userData.finances.expenses?.[currentYear]?.months?.[currentMonth];

    const incomeTotal = getMonthTotals(incomeMonth, {
      fallbackRate: dollarRate?.venta,
      today,
    }).ars;
    const expenseTotal = getMonthTotals(expenseMonth, {
      fallbackRate: dollarRate?.venta,
      today,
    }).ars;

    const savingsARS = userData.savings.amountARS || 0;
    const savingsUSD = userData.savings.amountUSD || 0;

    // Credit cards — mostrar mes anterior si no está pago
    const cardsObj = userData.creditCards || {};

    const prevMonth = currentMonth === 1 ? 12 : currentMonth - 1;
    const prevYear = currentMonth === 1 ? currentYear - 1 : currentYear;
    const currentMonthKey = `${currentYear}-${String(currentMonth).padStart(2, '0')}`;
    const prevMonthKey = `${prevYear}-${String(prevMonth).padStart(2, '0')}`;

    const currentCardsData = computeCardsData(cardsObj, currentYear, currentMonth, currentMonthKey, dollarRate);
    const prevCardsData = computeCardsData(cardsObj, prevYear, prevMonth, prevMonthKey, dollarRate);

    const hasUnpaidPrevious = prevCardsData.cards.some(c => c.total > 0 && !c.paid);
    const cardsData = hasUnpaidPrevious ? prevCardsData : currentCardsData;

    const rate = dollarRate?.venta || 1;
    const savingsFunds = userData.savingsFunds || {};

    // ── Datos del bloque Análisis ───────────────────────────────────────
    const flowMonths = buildFlowMonths({
      finances: userData.finances,
      currentYear,
      currentMonth,
      rate,
      today,
    });

    const charts = {
      flowMonths,
      categoryComparison: buildCategoryComparison({
        finances: userData.finances,
        creditCardPayments: userData.creditCardPayments,
        currentYear,
        currentMonth,
        rate,
        today,
      }),
      savingsEvolution: buildSavingsEvolution({
        savings: userData.savings,
        currentYear,
        currentMonth,
        currentUSD: savingsUSD,
      }),
      savingsArsTrace: buildSavingsArsTrace({
        savings: userData.savings,
        currentARS: savingsARS,
        days: 90,
        now: currentDate,
      }),
      futureCommitments: buildFutureCardCommitments({
        creditCards: cardsObj,
        creditCardPayments: userData.creditCardPayments,
        today,
      }),
      fundsFlow: buildFundsFlow({
        savingsFunds,
        currentYear,
        currentMonth,
      }),
      hasFunds: Object.keys(savingsFunds).length > 0,
    };

    return {
      incomeTotal,
      expenseTotal,
      savingsARS,
      savingsUSD,
      cards: cardsData.cards,
      totalPendiente: cardsData.totalPendiente,
      charts,
    };
  }, [userData, currentDate, currentYear, currentMonth, today, dollarRate]);

  const now = new Date();
  const todayLabel = `${DAYS[now.getDay()]} ${now.getDate()} de ${MONTHS[now.getMonth()]} de ${now.getFullYear()}`;

  // ── Loading state ────────────────────────────────────────────────────
  if (!snapshot) {
    return (
      <Layout>
        <BrandLoader minHeight="80vh" message="Cargando dashboard..." />
      </Layout>
    );
  }

  const cardsDates = snapshot.cards.find((c) => c.dates?.closingLabel && c.dates?.dueLabel)?.dates || null;
  const closingInfo = getDaysUntilDate(cardsDates?.closingDate, today);
  const dueInfo = getDaysUntilDate(cardsDates?.dueDate, today);
  const dueDays = dueInfo.days;
  const dueDaysLabel = dueInfo.label;
  const dueDaysColor = dueDays == null
    ? 'text.secondary'
    : dueDays < 0
      ? theme.palette.error.main
      : dueDays <= 3
        ? theme.palette.warning.main
        : 'text.secondary';
  // El cierre ya pasado es informativo, no una alerta: solo se resalta si está por llegar.
  const closingDaysColor = closingInfo.days == null || closingInfo.days < 0 || closingInfo.days > 3
    ? 'text.secondary'
    : theme.palette.warning.main;

  return (
    <Layout>
      <PageContainer wide>
        <Box sx={{ mb: { xs: 2.5, md: 3 }, px: 0.5 }}>
          <Typography
            variant="h5"
            fontWeight={800}
            sx={{ fontSize: { xs: '1.45rem', md: '1.5rem' }, letterSpacing: -0.4, lineHeight: 1.2 }}
          >
            {displayName ? `Hola, ${displayName}!` : 'Panel de control'}
          </Typography>
          <Typography variant="caption" color="text.secondary" sx={{ fontSize: { xs: 12, md: 12 } }}>
            {todayLabel}
          </Typography>
        </Box>

        {/* KPIs globales */}
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', lg: 'repeat(4, 1fr)' },
            gap: { xs: 1.25, md: 2 },
            mb: { xs: 2.5, md: 3 },
          }}
        >
          <KpiTile
            hero
            accent={theme.palette.secondary.main}
            label="AHORROS"
            value={formatAmount(snapshot.savingsARS)}
            sub={formatAmount(snapshot.savingsUSD, true)}
            subSx={{ fontSize: '1.05rem', fontWeight: 800, color: theme.palette.primary.main, letterSpacing: 0.3 }}
            icon={<SavingsOutlinedIcon sx={{ fontSize: 16, color: theme.palette.secondary.main }} />}
          />
          <KpiTile
            icon={<TrendingDownIcon sx={{ fontSize: 16, color: theme.palette.error.main }} />}
            label="GASTOS"
            value={formatAmount(snapshot.expenseTotal)}
            valueColor={theme.palette.error.main}
          />
          <KpiTile
            icon={<TrendingUpIcon sx={{ fontSize: 16, color: theme.palette.success.main }} />}
            label="INGRESOS"
            value={formatAmount(snapshot.incomeTotal)}
            valueColor={theme.palette.success.main}
          />
          <KpiTile
            icon={<CreditCardOutlinedIcon sx={{ fontSize: 16, color: theme.palette.warning.main }} />}
            label="TARJETAS"
            value={snapshot.totalPendiente > 0 ? formatAmount(snapshot.totalPendiente) : '—'}
            valueColor={snapshot.totalPendiente > 0 ? theme.palette.warning.main : undefined}
            sub={cardsDates ? (
              <Box
                component="span"
                sx={{
                  display: 'grid',
                  gridTemplateColumns: 'auto minmax(0, 1fr)',
                  columnGap: 0.75,
                  rowGap: 0.25,
                  alignItems: 'baseline',
                  lineHeight: 1.2,
                }}
              >
                <Box
                  component="span"
                  title="Cierre"
                  sx={{
                    fontSize: '0.68rem',
                    fontWeight: 600,
                    letterSpacing: 0.8,
                    textTransform: 'uppercase',
                    color: 'text.secondary',
                  }}
                >
                  C
                </Box>
                <Box
                  component="span"
                  sx={{
                    display: 'inline-flex',
                    alignItems: 'baseline',
                    gap: 0.5,
                    fontSize: '0.9rem',
                    fontWeight: 700,
                    color: 'text.primary',
                  }}
                >
                  {cardsDates.closingLabel}
                  {closingInfo.label && (
                    <Box
                      component="span"
                      title={
                        closingInfo.days > 0
                          ? `Faltan ${closingInfo.days} días para el cierre`
                          : closingInfo.days === 0
                            ? 'Cierra hoy'
                            : `Cerró hace ${Math.abs(closingInfo.days)} días`
                      }
                      sx={{
                        fontSize: '0.78rem',
                        fontWeight: 800,
                        color: closingDaysColor,
                        fontVariantNumeric: 'tabular-nums',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      ({closingInfo.label})
                    </Box>
                  )}
                </Box>
                <Box
                  component="span"
                  title="Vencimiento"
                  sx={{
                    fontSize: '0.68rem',
                    fontWeight: 600,
                    letterSpacing: 0.8,
                    textTransform: 'uppercase',
                    color: 'text.secondary',
                  }}
                >
                  V
                </Box>
                <Box
                  component="span"
                  sx={{
                    display: 'inline-flex',
                    alignItems: 'baseline',
                    gap: 0.5,
                    fontSize: '0.9rem',
                    fontWeight: 700,
                    color: 'text.primary',
                  }}
                >
                  {cardsDates.dueLabel}
                  {dueDaysLabel && (
                    <Box
                      component="span"
                      title={dueDays > 0 ? `Faltan ${dueDays} días` : dueDays === 0 ? 'Vence hoy' : `Venció hace ${Math.abs(dueDays)} días`}
                      sx={{
                        fontSize: '0.78rem',
                        fontWeight: 800,
                        color: dueDaysColor,
                        fontVariantNumeric: 'tabular-nums',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      ({dueDaysLabel})
                    </Box>
                  )}
                </Box>
              </Box>
            ) : 'Al día'}
          />
        </Box>

        {/* Acciones rápidas */}
        <SectionLabel sx={{ px: 0, mb: 1 }}>Acciones rápidas</SectionLabel>
        <Box sx={{ mb: { xs: 2.5, md: 3 } }}>
          <QuickActions onNavigate={(route, state) => navigate(route, { state: state || undefined })} />
        </Box>

        {/* Análisis */}
        <SectionLabel sx={{ px: 0, mb: 1.5 }}>Análisis</SectionLabel>
        <LazyHomeCharts data={snapshot.charts} />
      </PageContainer>
      {isBirthday && !alreadySeen && (
        <BirthdayOverlay onDismiss={() => sessionStorage.setItem('bdaySeen', todayDDMM)} />
      )}
    </Layout>
  );
};

export default Home;
