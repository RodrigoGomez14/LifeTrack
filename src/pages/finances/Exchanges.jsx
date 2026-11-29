import React, { useState, useMemo, useRef, useLayoutEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box,
  Typography,
  Card,
  Avatar,
  CircularProgress,
  alpha,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { motion, useMotionValue, animate } from 'framer-motion';
import SwapHorizIcon from '@mui/icons-material/SwapHoriz';

import Layout from '../../components/layout/Layout';
import { paths } from '../../navigation/paths';
import { useMonthYear } from '../../hooks/useMonthYear';
import MonthNav from '../../components/shared/MonthNav';
import ExchangesTransactionsList from '../../components/finances/ExchangesTransactionsList';
import ExchangesDesktop from '../../components/finances/ExchangesDesktop';
import { DashedAddCard, AnimatedGroup, AnimatedItem, AnimatedValue } from '../../design-system';
import { computeMonthData, formatARS, formatUSD } from '../../components/finances/exchangesHelpers';
import { useUserDataSlices } from '../../hooks/useUserDataSlices';
import { useExchangeYears } from '../../hooks/useExchangeYears';
import { useCarouselWidth } from '../../hooks/useCarouselWidth';
import { useIsDesktop } from '../../hooks/useIsDesktop';
import { PAGE_MAX_WIDTH } from '../../design-system/layoutTokens';
import { CAROUSEL_SPRING } from '../../design-system/motionTokens';

const ExchangeMonthPanel = ({ monthData, selectedYear, selectedMonth, expandedTxIdx, setExpandedTxIdx }) => {
  const theme = useTheme();
  const navigate = useNavigate();
  const { transactions, totalCompras, totalVentas, netUSD, dateGroups } = monthData;
  const now = new Date();
  const isCurrentMonth = selectedYear === now.getFullYear() && selectedMonth === now.getMonth() + 1;

  return (
    <Box sx={{ maxWidth: PAGE_MAX_WIDTH, mx: 'auto', width: '100%' }}>
      <AnimatedGroup skipEnter sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        {/* 1. Card principal de resumen */}
        {transactions.length > 0 && (
          <AnimatedItem>
            <Card elevation={0} sx={{ mx: 2, borderRadius: 4, overflow: 'hidden', background: `linear-gradient(160deg, ${alpha(theme.palette.primary.main, 0.08)} 0%, ${alpha(theme.palette.primary.main, 0.02)} 100%)`, border: `1px solid ${alpha(theme.palette.primary.main, 0.15)}` }}>
              <Box sx={{ p: 3, textAlign: 'center' }}>
                <Typography variant="caption" sx={{ fontWeight: 700, letterSpacing: 1, color: 'text.secondary' }}>FLUJO NETO USD</Typography>
                <Typography variant="h2" sx={{ fontWeight: 800, letterSpacing: -1, color: netUSD >= 0 ? theme.palette.info.main : theme.palette.warning.main, mt: 1, fontSize: { xs: '2.15rem', sm: '3rem' } }}>
                  <AnimatedValue value={formatUSD(Math.abs(netUSD))} align="center" />
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, pb: 2 }}>
                  Volumen total: <AnimatedValue value={formatARS(totalCompras + totalVentas)} />
                </Typography>
              </Box>
              <Box sx={{ borderTop: `1px solid ${alpha(theme.palette.primary.main, 0.15)}` }} />
              <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', py: 2, px: 1 }}>
                <Box sx={{ textAlign: 'center' }}><Typography variant="caption" sx={{ fontWeight: 600, letterSpacing: 0.5, color: 'text.secondary', fontSize: { xs: 11, md: 12 } }}>COMPRAS</Typography><Typography variant="body1" sx={{ fontWeight: 700, mt: 0.25, color: 'info.main' }}><AnimatedValue value={formatARS(totalCompras)} align="center" /></Typography></Box>
                <Box sx={{ textAlign: 'center', borderLeft: `1px solid ${alpha(theme.palette.primary.main, 0.15)}`, borderRight: `1px solid ${alpha(theme.palette.primary.main, 0.15)}` }}><Typography variant="caption" sx={{ fontWeight: 600, letterSpacing: 0.5, color: 'text.secondary', fontSize: { xs: 11, md: 12 } }}>VENTAS</Typography><Typography variant="body1" sx={{ fontWeight: 700, mt: 0.25, color: 'warning.main' }}><AnimatedValue value={formatARS(totalVentas)} align="center" /></Typography></Box>
                <Box sx={{ textAlign: 'center' }}><Typography variant="caption" sx={{ fontWeight: 600, letterSpacing: 0.5, color: 'text.secondary', fontSize: { xs: 11, md: 12 } }}>TRANSACCIONES</Typography><Typography variant="h6" sx={{ fontWeight: 700, mt: 0.25 }}><AnimatedValue value={transactions.length} align="center" /></Typography></Box>
              </Box>
            </Card>
          </AnimatedItem>
        )}

        {transactions.length === 0 && (
          <AnimatedItem>
            <Card elevation={0} sx={{ mx: 2, borderRadius: 4, p: 4, textAlign: 'center', border: `1px dashed ${theme.palette.divider}` }}>
              <Avatar sx={{ bgcolor: alpha(theme.palette.primary.main, 0.12), color: theme.palette.primary.main, width: 56, height: 56, mx: 'auto', mb: 1.5 }}><SwapHorizIcon fontSize="medium" /></Avatar>
              <Typography variant="h6" sx={{ fontWeight: 700, mb: 0.5 }}>Sin exchanges este mes</Typography>
              <Typography variant="body2" color="text.secondary">Tus compras y ventas de USD aparecerán acá</Typography>
            </Card>
          </AnimatedItem>
        )}

        {/* 2. Card fantasma — solo mes actual */}
        {isCurrentMonth && (
          <AnimatedItem>
            <Box sx={{ px: 2 }}>
              <DashedAddCard label="Nuevo exchange" desc={transactions.length === 0 ? 'Registrá tu primer exchange' : 'Comprá o vendé USD'} onClick={() => navigate(paths.exchangeNew)} />
            </Box>
          </AnimatedItem>
        )}

        {/* 3. Movimientos */}
        {dateGroups.length > 0 && (
          <AnimatedItem>
            <ExchangesTransactionsList
              dateGroups={dateGroups}
              expandedTxIdx={expandedTxIdx}
              setExpandedTxIdx={setExpandedTxIdx}
            />
          </AnimatedItem>
        )}
      </AnimatedGroup>
    </Box>
  );
};

const Exchanges = () => {
  const userData = useUserDataSlices('exchanges');
  const navigate = useNavigate();
  const isDesktop = useIsDesktop();

  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;

  const {
    month: selectedMonth,
    year: selectedYear,
    setMonth: setSelectedMonth,
    setYear: setSelectedYear,
    setMonthYear,
  } = useMonthYear();
  const [expandedTxIdx, setExpandedTxIdx] = useState(null);

  const touchStartX = useRef(0);
  const touchStartY = useRef(0);
  const isDragging = useRef(false);
  const animatingRef = useRef(false);

  const { containerRef, width: panelW } = useCarouselWidth();
  const panX = useMotionValue(-panelW);
  // El salto al centro ocurre después del commit del mes nuevo, antes del
  // paint: evita el flash del mes anterior al terminar el swipe.
  useLayoutEffect(() => { panX.jump(-panelW); }, [panelW, panX, selectedMonth, selectedYear]);

  const pM = selectedMonth === 1 ? 12 : selectedMonth - 1;
  const pY = selectedMonth === 1 ? selectedYear - 1 : selectedYear;
  const nM = selectedMonth === 12 ? 1 : selectedMonth + 1;
  const nY = selectedMonth === 12 ? selectedYear + 1 : selectedYear;

  const exchangeLoaded = useExchangeYears(selectedYear);
  // Prefetch de los paneles vecinos del carrusel; no bloquea el actual.
  useExchangeYears(pY, nY);

  const cur = useMemo(() => computeMonthData(userData, selectedYear, selectedMonth), [userData, selectedYear, selectedMonth]);
  const prevMD = useMemo(() => computeMonthData(userData, pY, pM), [userData, pY, pM]);
  const nextMD = useMemo(() => computeMonthData(userData, nY, nM), [userData, nY, nM]);

  const disabledNext = selectedYear > currentYear || (selectedYear === currentYear && selectedMonth >= currentMonth);

  const doPrev = () => {
    setExpandedTxIdx(null);
    if (selectedMonth === 1) setMonthYear(12, selectedYear - 1);
    else setSelectedMonth(selectedMonth - 1);
  };
  const doNext = () => {
    if (disabledNext) return;
    setExpandedTxIdx(null);
    if (selectedMonth === 12) setMonthYear(1, selectedYear + 1);
    else setSelectedMonth(selectedMonth + 1);
  };

  // Los controles de período actualizan el mes en el mismo frame. El swipe
  // conserva su animación, pero tocar la tira de meses no espera al carrusel.
  const handleMonthChange = (m) => {
    setSelectedMonth(m);
  };

  const handleYearChange = (y) => {
    setSelectedYear(y);
  };

  // Salto directo desde el selector de mes: cambia año y mes sin animar
  // el carrusel paso a paso.
  const handleJump = (m, y) => {
    setExpandedTxIdx(null);
    setMonthYear(m, y);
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
    if (!isDragging.current && Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy)) {
      isDragging.current = true;
    }
    if (isDragging.current) panX.set(-panelW + dx);
  };

  const onTouchEnd = () => {
    if (!isDragging.current) return;
    isDragging.current = false;
    const offset = panX.get() + panelW;
    const threshold = panelW * 0.3;
    if (offset < -threshold && !disabledNext) {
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

  return (
    <Layout>
      <Box sx={{ minHeight: '100vh', pb: 2 }}
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
      >
        <MonthNav year={selectedYear} month={selectedMonth} onYearChange={handleYearChange} onMonthChange={handleMonthChange} onJump={handleJump} disabledNext={disabledNext} animateLabel />

        {!exchangeLoaded ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
            <CircularProgress />
          </Box>
        ) : isDesktop ? (
          <ExchangesDesktop
            monthData={cur}
            userData={userData}
            selectedYear={selectedYear}
            selectedMonth={selectedMonth}
            expandedTxIdx={expandedTxIdx}
            setExpandedTxIdx={setExpandedTxIdx}
            onAdd={() => navigate(paths.exchangeNew)}
          />
        ) : (
          <Box ref={containerRef} sx={{ overflow: 'hidden', pt: 1.5 }}>
            <motion.div style={{ display: 'flex', x: panX, width: panelW * 3 }}>
              <Box
                sx={{ minWidth: panelW, contentVisibility: 'auto', containIntrinsicSize: '1px 560px' }}
                aria-hidden="true"
                inert=""
              >
                <ExchangeMonthPanel monthData={prevMD} selectedYear={pY} selectedMonth={pM} expandedTxIdx={expandedTxIdx} setExpandedTxIdx={setExpandedTxIdx} />
              </Box>
              <Box sx={{ minWidth: panelW }}>
                <ExchangeMonthPanel monthData={cur} selectedYear={selectedYear} selectedMonth={selectedMonth} expandedTxIdx={expandedTxIdx} setExpandedTxIdx={setExpandedTxIdx} />
              </Box>
              <Box
                sx={{ minWidth: panelW, contentVisibility: 'auto', containIntrinsicSize: '1px 560px' }}
                aria-hidden="true"
                inert=""
              >
                <ExchangeMonthPanel monthData={nextMD} selectedYear={nY} selectedMonth={nM} expandedTxIdx={expandedTxIdx} setExpandedTxIdx={setExpandedTxIdx} />
              </Box>
            </motion.div>
          </Box>
        )}
      </Box>
    </Layout>
  );
};

export default Exchanges;
