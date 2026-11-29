import React, { useMemo, useRef, useLayoutEffect } from 'react';
import { Box } from '@mui/material';
import { useLocation, useNavigate } from 'react-router-dom';
import { motion, useMotionValue, animate } from 'framer-motion';
import Layout from '../../components/layout/Layout';
import { paths, withQuery } from '../../navigation/paths';
import { useMonthYear } from '../../hooks/useMonthYear';
import { useStore } from '../../store';
import { useUserDataSlices } from '../../hooks/useUserDataSlices';
import { useFinanceYears } from '../../hooks/useFinanceYears';
import {
  getCardClosingDates,
  filterAndSortBillingPeriodTransactions,
  getCardMonthDates,
  isBeyondFutureLimit,
  extractPendingPayments,
  getPaymentTotal,
} from '../../components/finances/creditCardsHelpers';
import MonthNav from '../../components/shared/MonthNav';
import TarjetasListView from '../../components/finances/TarjetasListView';
import CreditCardsDesktop from '../../components/finances/CreditCardsDesktop';
import { useCarouselWidth } from '../../hooks/useCarouselWidth';
import { useIsDesktop } from '../../hooks/useIsDesktop';
import { PAGE_MAX_WIDTH } from '../../design-system/layoutTokens';
import { CAROUSEL_SPRING } from '../../design-system/motionTokens';


const computeMonth = (userData, cards, year, month, rate) => {
  if (!userData?.creditCards || cards.length === 0) return null;

  const allCardTransactions = {};
  cards.forEach((card) => {
    const cardTransactions = userData.creditCards.transactions?.[card.id];
    if (!cardTransactions) { allCardTransactions[card.id] = []; return; }
    const cardData = userData.creditCards[card.id];
    const { prevClosingDate, currentClosingDate } = getCardClosingDates(cardData, year, month);
    allCardTransactions[card.id] = filterAndSortBillingPeriodTransactions(cardTransactions, prevClosingDate, currentClosingDate);
  });

  const cardSummaryDates = {};
  cards.forEach((card) => {
    // Fechas del período desde la fuente única (mismo criterio que Home).
    const dates = getCardMonthDates(card, year, month);
    const today = new Date();
    const isFutureMonth = year > today.getFullYear() || (year === today.getFullYear() && month > today.getMonth() + 1);
    cardSummaryDates[card.id] = { ...dates, isFutureMonth };
  });

  const getCardTotal = (cardId) => { if (!allCardTransactions[cardId]) return 0; return allCardTransactions[cardId].reduce((s, t) => s + t.amount, 0); };
  const getCardTotalNativeUSD = (cardId) => { if (!allCardTransactions[cardId]) return 0; return allCardTransactions[cardId].reduce((s, t) => t.currency === 'USD' ? s + (t.amountUSD || 0) : s, 0); };
  const getAllCardsTotal = () => cards.reduce((s, c) => s + getCardTotal(c.id), 0);
  const getAllCardsTotalNativeUSD = () => cards.reduce((s, c) => s + getCardTotalNativeUSD(c.id), 0);
  const today = new Date();
  const isPastMonth = year < today.getFullYear() || (year === today.getFullYear() && month < today.getMonth() + 1);
  const monthKey = `${year}-${String(month).padStart(2, '0')}`;
  const paymentRecord = userData?.creditCardPayments?.[monthKey];
  const paymentTotal = getPaymentTotal(paymentRecord);
  const combinedTotal = getAllCardsTotal() + getAllCardsTotalNativeUSD() * rate;
  const displayTotal = isPastMonth && paymentTotal > 0 ? paymentTotal : combinedTotal;
  const isCardPaid = (cardId) => { if (!cardId) return false; return !!userData?.creditCards?.[cardId]?.payments?.[monthKey]; };
  const areCardsActuallyPaid = () => { if (userData?.creditCardPayments?.[monthKey]) return true; if (cards.length === 0) return true; const w = cards.filter((c) => getCardTotal(c.id) > 0); if (w.length === 0) return true; return w.every((c) => isCardPaid(c.id)); };

  const todayDay = today.getDate();
  const isPastClosing = cards.some((card) => {
    const total = getCardTotal(card.id);
    const dates = cardSummaryDates[card.id];
    if (total <= 0 || !dates) return false;
    if (isPastMonth) return true;
    return todayDay >= dates.closingDay;
  });
  const showPaymentButton = isPastClosing && !areCardsActuallyPaid() && displayTotal > 0;

  return { cards, cardSummaryDates, cardTransactions: allCardTransactions, getCardTotal, getCardTotalNativeUSD, displayTotal, isCardPaid, showPaymentButton };
};

const CreditCards = () => {
  const userData = useUserDataSlices('creditCards', 'finances', 'savings', 'creditCardPayments');
  const dollarRate = useStore((s) => s.dollarRate);
  const navigate = useNavigate();
  const location = useLocation();
  const isDesktop = useIsDesktop();

  const {
    month: selectedMonth,
    year: selectedYear,
    setMonth: setSelectedMonth,
    setYear: setSelectedYear,
    setMonthYear,
  } = useMonthYear();

  // Las cuotas pendientes pueden estar en el año anterior/siguiente.
  useFinanceYears(selectedYear - 1, selectedYear, selectedYear + 1);

  const cards = useMemo(() => {
    if (!userData?.creditCards) return [];
    return Object.keys(userData.creditCards).filter((k) => k !== 'transactions').map((id) => ({ id, ...userData.creditCards[id] }));
  }, [userData]);

  const pendingPayments = useMemo(
    () => extractPendingPayments(userData?.finances),
    [userData]
  );

  const touchStartX = useRef(0);
  const touchStartY = useRef(0);
  const isDragging = useRef(false);
  const animatingRef = useRef(false);

  const { containerRef, width: panelW } = useCarouselWidth();
  const panX = useMotionValue(-panelW);
  // Saltar al centro después de que React commitea el mes nuevo, antes del
  // paint. Evita el flash del mes anterior al terminar el swipe.
  useLayoutEffect(() => { panX.jump(-panelW); }, [panelW, panX, selectedMonth, selectedYear]);

  const pM = selectedMonth === 1 ? 12 : selectedMonth - 1;
  const pY = selectedMonth === 1 ? selectedYear - 1 : selectedYear;
  const nM = selectedMonth === 12 ? 1 : selectedMonth + 1;
  const nY = selectedMonth === 12 ? selectedYear + 1 : selectedYear;

  const rate = dollarRate?.venta || 1;
  const curData = useMemo(() => computeMonth(userData, cards, selectedYear, selectedMonth, rate), [userData, cards, selectedYear, selectedMonth, rate]);
  const prevData = useMemo(() => computeMonth(userData, cards, pY, pM, rate), [userData, cards, pY, pM, rate]);
  const nextData = useMemo(() => computeMonth(userData, cards, nY, nM, rate), [userData, cards, nY, nM, rate]);

  const openDetail = (cardId) => {
    const from = withQuery(location.pathname, { mes: selectedMonth, anio: selectedYear });
    navigate(
      withQuery(paths.card(cardId), { mes: selectedMonth, anio: selectedYear }),
      { state: { from, focusCardId: cardId } }
    );
  };
  const openMultiPayment = (m, y) => navigate(paths.cardPay({ mes: m, anio: y }));
  const openAdd = () => navigate(paths.cardNew);

  const isNextDisabled = isBeyondFutureLimit(
    selectedMonth === 12 ? selectedYear + 1 : selectedYear,
    selectedMonth === 12 ? 1 : selectedMonth + 1, 3
  );

  // Los controles de período cambian el mes en el mismo frame. Antes se
  // animaba primero el carrusel y recién después se actualizaba el estado:
  // eso hacía que la navegación se sintiera con delay. El swipe sigue
  // animando su propio gesto, pero tocar la tira de meses no espera.
  const handleMonthChange = (m) => {
    setSelectedMonth(m);
  };

  const handleYearChange = (y) => {
    setSelectedYear(y);
  };

  // Salto directo desde el selector de mes: cambia año y mes sin animar
  // el carrusel paso a paso.
  const handleJump = (m, y) => {
    setMonthYear(m, y);
  };

  const doPrev = () => {
    if (selectedMonth === 1) setMonthYear(12, selectedYear - 1);
    else setSelectedMonth(selectedMonth - 1);
  };
  const doNext = () => {
    if (isNextDisabled) return;
    if (selectedMonth === 12) setMonthYear(1, selectedYear + 1);
    else setSelectedMonth(selectedMonth + 1);
  };

  const onTouchStart = (e) => {
    if (e.touches.length !== 1) return;
    const x = e.touches[0].clientX;
    const margin = panelW * 0.05;
    if (x < margin || x > panelW - margin) return;
    touchStartX.current = x;
    touchStartY.current = e.touches[0].clientY;
    isDragging.current = false;
  };

  const onTouchMove = (e) => {
    if (e.touches.length !== 1) return;
    const dx = e.touches[0].clientX - touchStartX.current;
    const dy = e.touches[0].clientY - touchStartY.current;
    if (!isDragging.current && Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy)) isDragging.current = true;
    if (isDragging.current) panX.set(-panelW + dx);
  };

  const onTouchEnd = () => {
    if (!isDragging.current) return;
    isDragging.current = false;
    const offset = panX.get() + panelW;
    const threshold = panelW * 0.3;
    if (offset < -threshold && !isNextDisabled) {
      animatingRef.current = true;
      animate(panX, -panelW * 2, CAROUSEL_SPRING).then(() => {
        animatingRef.current = false;
        doNext();
      });
    } else if (offset > threshold) {
      animatingRef.current = true;
      animate(panX, 0, CAROUSEL_SPRING).then(() => {
        animatingRef.current = false;
        doPrev();
      });
    } else {
      animate(panX, -panelW, CAROUSEL_SPRING);
    }
  };

  const renderList = (data, year, month) => {
    if (!data) return null;
    return (
      <TarjetasListView
        cards={data.cards}
        selectedYear={year}
        selectedMonth={month}
        cardDates={data.cardSummaryDates}
        getCardTotal={data.getCardTotal}
        getCardTotalNativeUSD={data.getCardTotalNativeUSD}
        isCardPaid={data.isCardPaid}
        displayTotal={data.displayTotal}
        showPaymentButton={data.showPaymentButton}
        onCardClick={openDetail}
        onAddCard={openAdd}
        onOpenPayment={() => openMultiPayment(month, year)}
        pendingPayments={year === selectedYear && month === selectedMonth ? pendingPayments : []}
      />
    );
  };

  return (
    <Layout>
      <MonthNav year={selectedYear} month={selectedMonth} onYearChange={handleYearChange} onMonthChange={handleMonthChange} onJump={handleJump} disabledNext={isNextDisabled} animateLabel />

      {isDesktop ? (
        <CreditCardsDesktop
          data={curData}
          userData={userData}
          selectedYear={selectedYear}
          selectedMonth={selectedMonth}
          initialFocusCardId={location.state?.focusCardId}
          onCardClick={openDetail}
          onAddCard={openAdd}
          onOpenPayment={() => openMultiPayment(selectedMonth, selectedYear)}
          pendingPayments={pendingPayments}
        />
      ) : (
        <Box onTouchStart={onTouchStart} onTouchMove={onTouchMove} onTouchEnd={onTouchEnd}>
          <Box ref={containerRef} sx={{ overflow: 'hidden' }}>
            <motion.div style={{ display: 'flex', x: panX, width: panelW * 3 }}>
              <Box
                sx={{ minWidth: panelW, py: 2, contentVisibility: 'auto', containIntrinsicSize: '1px 500px' }}
                aria-hidden="true"
                inert=""
              >
                <Box sx={{ maxWidth: PAGE_MAX_WIDTH, mx: 'auto', px: 2 }}>{renderList(prevData, pY, pM)}</Box>
              </Box>
              <Box sx={{ minWidth: panelW, py: 2 }}>
                <Box sx={{ maxWidth: PAGE_MAX_WIDTH, mx: 'auto', px: 2 }}>{renderList(curData, selectedYear, selectedMonth)}</Box>
              </Box>
              <Box
                sx={{ minWidth: panelW, py: 2, contentVisibility: 'auto', containIntrinsicSize: '1px 500px' }}
                aria-hidden="true"
                inert=""
              >
                <Box sx={{ maxWidth: PAGE_MAX_WIDTH, mx: 'auto', px: 2 }}>{renderList(nextData, nY, nM)}</Box>
              </Box>
            </motion.div>
          </Box>
        </Box>
      )}
    </Layout>
  );
};

export default CreditCards;
