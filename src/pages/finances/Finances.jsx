import React, { useState, useEffect, useLayoutEffect, useRef, useMemo } from 'react';
import {
  Box,
  CircularProgress,
} from '@mui/material';
import { motion, useMotionValue, animate } from 'framer-motion';
import { useStore } from '../../store';
import { useUserDataSlices } from '../../hooks/useUserDataSlices';
import { useFinanceYears } from '../../hooks/useFinanceYears';
import { formatAmount, getMonthName } from '../../utils';
import { getMonthTotals, getCategoryTotals } from '../../domain/finances/aggregate';
import { AnimatedGroup, AnimatedItem } from '../../design-system';
import { PAGE_MAX_WIDTH } from '../../design-system/layoutTokens';
import { CAROUSEL_SPRING } from '../../design-system/motionTokens';
import { useCarouselWidth } from '../../hooks/useCarouselWidth';
import MonthNav from '../../components/shared/MonthNav';
import FinancesMonthSummary from '../../components/finances/FinancesMonthSummary';
import FinancesTransactionsList from '../../components/finances/FinancesTransactionsList';
import FinancesDesktop from '../../components/finances/FinancesDesktop';
import { useIsDesktop } from '../../hooks/useIsDesktop';
import { useMonthYear } from '../../hooks/useMonthYear';

const calcMonthlyData = (financesNode, dataType, year, month, dollarRateVenta) => {
  const monthData = financesNode?.[dataType]?.[year]?.months?.[month];
  if (!monthData) return null;

  const options = { fallbackRate: dollarRateVenta };
  if (monthData.data && Array.isArray(monthData.data)) {
    const totals = getMonthTotals(monthData, options);
    const { categoryData, sorted } = getCategoryTotals(monthData, options);
    return {
      ...monthData,
      total: totals.ars,
      totalUSD: totals.usd,
      formattedTotal: formatAmount(totals.ars),
      formattedTotalUSD: formatAmount(totals.usd, true),
      categoryData,
      sortedCategories: sorted,
    };
  }

  // Compatibilidad con nodos viejos que ya venían agregados.
  if (monthData.categories) {
    const total = monthData.total || 0;
    const categoryData = {};
    Object.entries(monthData.categories).forEach(([c, d]) => {
      categoryData[c] = {
        total: d.total,
        percentage: total > 0 ? (d.total / total) * 100 : 0,
        subcategories: { ...d.subcategories },
      };
    });
    return {
      ...monthData,
      formattedTotal: formatAmount(total),
      formattedTotalUSD: formatAmount(monthData.totalUSD ?? total / (dollarRateVenta || 1), true),
      categoryData,
      sortedCategories: Object.entries(categoryData).sort((a, b) => b[1].total - a[1].total),
    };
  }

  return null;
};

const Panel = ({ monthlyData, monthlyTrendsData, userData, dataType, selectedYear, selectedMonth, dollarRate }) => (
  <Box sx={{ maxWidth: PAGE_MAX_WIDTH, mx: 'auto', width: '100%' }}>
    <AnimatedGroup>
      <AnimatedItem>
        <FinancesMonthSummary monthlyData={monthlyData} monthlyTrendsData={monthlyTrendsData} dataType={dataType} selectedYear={selectedYear} selectedMonth={selectedMonth} dollarRate={dollarRate} userData={userData} />
      </AnimatedItem>
      <AnimatedItem>
        <Box id="finances-transactions-anchor">
          <FinancesTransactionsList userData={userData} dataType={dataType} selectedYear={selectedYear} selectedMonth={selectedMonth} dollarRate={dollarRate} />
        </Box>
      </AnimatedItem>
    </AnimatedGroup>
  </Box>
);

export const FinancesPage = ({ dataType, title }) => {
  const userData = useUserDataSlices('finances', 'savings');
  const dollarRate = useStore((s) => s.dollarRate);
  const isDesktop = useIsDesktop();

  const {
    month: selectedMonth,
    year: selectedYear,
    setMonth: setSelectedMonth,
    setYear: setSelectedYear,
    setMonthYear,
  } = useMonthYear();

  const touchStartX = useRef(0);
  const touchStartY = useRef(0);
  const isDragging = useRef(false);
  const animatingRef = useRef(false);

  const { containerRef, width: panelW } = useCarouselWidth();
  const panX = useMotionValue(-panelW);
  // Al cambiar el mes/año, los paneles se reordenan. Saltamos al centro
  // recién cuando React ya commiteó el nuevo mes, antes de pintar: así nunca
  // se ve el panel del mes anterior durante un frame.
  useLayoutEffect(() => { panX.jump(-panelW); }, [panelW, panX, selectedMonth, selectedYear]);

  const [monthlyTrendsData, setMonthlyTrendsData] = useState({ months: [], expenses: [], incomes: [], balance: [] });
  useEffect(() => {
    if (!userData?.finances) return;
    const sumMonth = (monthData) => (
      monthData?.data && Array.isArray(monthData.data)
        ? getMonthTotals(monthData, { fallbackRate: dollarRate?.venta }).ars
        : monthData?.total || 0
    );
    const exp = Array(12).fill(0), inc = Array(12).fill(0);
    if (userData.finances.expenses?.[selectedYear]?.months) Object.keys(userData.finances.expenses[selectedYear].months).forEach((m) => { exp[parseInt(m, 10) - 1] = sumMonth(userData.finances.expenses[selectedYear].months[m]); });
    if (userData.finances.incomes?.[selectedYear]?.months) Object.keys(userData.finances.incomes[selectedYear].months).forEach((m) => { inc[parseInt(m, 10) - 1] = sumMonth(userData.finances.incomes[selectedYear].months[m]); });
    setMonthlyTrendsData({ months: Array.from({ length: 12 }, (_, i) => getMonthName(i + 1).substring(0, 3)), expenses: exp, incomes: inc, balance: inc.map((v, i) => v - exp[i]) });
  }, [userData, selectedYear, dollarRate]);

  const cur = useMemo(() => userData ? calcMonthlyData(userData.finances, dataType, selectedYear, selectedMonth, dollarRate?.venta) : null, [userData, dataType, selectedYear, selectedMonth, dollarRate]);
  const pM = selectedMonth === 1 ? 12 : selectedMonth - 1;
  const pY = selectedMonth === 1 ? selectedYear - 1 : selectedYear;
  const nM = selectedMonth === 12 ? 1 : selectedMonth + 1;
  const nY = selectedMonth === 12 ? selectedYear + 1 : selectedYear;
  const prevMD = useMemo(() => userData ? calcMonthlyData(userData.finances, dataType, pY, pM, dollarRate?.venta) : null, [userData, dataType, pY, pM, dollarRate]);
  const nextMD = useMemo(() => userData ? calcMonthlyData(userData.finances, dataType, nY, nM, dollarRate?.venta) : null, [userData, dataType, nY, nM, dollarRate]);
  const financeLoaded = useFinanceYears(selectedYear);
  // Prefetch de los vecinos del carrusel; no bloquea el panel actual.
  useFinanceYears(pY, nY);

  if (!userData || !userData.finances || !userData.savings || !financeLoaded) {
    return <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '60vh' }}><CircularProgress /></Box>;
  }

  const today = new Date();
  const nxtM = selectedMonth === 12 ? 1 : selectedMonth + 1;
  const nxtY = selectedMonth === 12 ? selectedYear + 1 : selectedYear;
  const dNext = nxtY > today.getFullYear() || (nxtY === today.getFullYear() && nxtM > today.getMonth() + 1);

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
    setMonthYear(m, y);
  };

  const doPrev = () => {
    if (selectedMonth === 1) setMonthYear(12, selectedYear - 1);
    else setSelectedMonth(selectedMonth - 1);
  };
  const doNext = () => {
    if (dNext) return;
    if (selectedMonth === 12) setMonthYear(1, selectedYear + 1);
    else setSelectedMonth(selectedMonth + 1);
  };

  const onTouchStart = (e) => {
    if (e.touches.length !== 1) return;
    touchStartX.current = e.touches[0].clientX;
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
    if (offset < -threshold && !dNext) {
      animatingRef.current = true;
      const target = -panelW * 2;
      animate(panX, target, CAROUSEL_SPRING).then(() => {
        animatingRef.current = false;
        doNext();
      });
    } else if (offset > threshold) {
      animatingRef.current = true;
      const target = 0;
      animate(panX, target, CAROUSEL_SPRING).then(() => {
        animatingRef.current = false;
        doPrev();
      });
    } else {
      animate(panX, -panelW, CAROUSEL_SPRING);
    }
  };

  return (
    <Box
      sx={{ minHeight: { xs: '100vh', lg: 0 }, pb: { xs: 2, lg: 0 } }}
      onTouchStart={onTouchStart}
      onTouchMove={onTouchMove}
      onTouchEnd={onTouchEnd}
    >
      <MonthNav year={selectedYear} month={selectedMonth} onYearChange={handleYearChange} onMonthChange={handleMonthChange} onJump={handleJump} disabledNext={dNext} animateLabel />

      {isDesktop ? (
        <FinancesDesktop
          monthlyData={cur}
          prevMonthlyData={prevMD}
          monthlyTrendsData={monthlyTrendsData}
          dataType={dataType}
          selectedYear={selectedYear}
          selectedMonth={selectedMonth}
          dollarRate={dollarRate}
          userData={userData}
        />
      ) : (
        <Box ref={containerRef} sx={{ overflow: 'hidden' }}>
          <motion.div style={{ display: 'flex', x: panX, width: panelW * 3 }}>
            <Box
              sx={{ minWidth: panelW, contentVisibility: 'auto', containIntrinsicSize: '1px 560px' }}
              aria-hidden="true"
              inert=""
            >
              <Panel monthlyData={prevMD} monthlyTrendsData={monthlyTrendsData} userData={userData} dataType={dataType} selectedYear={pY} selectedMonth={pM} dollarRate={dollarRate} />
            </Box>
            <Box sx={{ minWidth: panelW }}>
              <Panel monthlyData={cur} monthlyTrendsData={monthlyTrendsData} userData={userData} dataType={dataType} selectedYear={selectedYear} selectedMonth={selectedMonth} dollarRate={dollarRate} />
            </Box>
            <Box
              sx={{ minWidth: panelW, contentVisibility: 'auto', containIntrinsicSize: '1px 560px' }}
              aria-hidden="true"
              inert=""
            >
              <Panel monthlyData={nextMD} monthlyTrendsData={monthlyTrendsData} userData={userData} dataType={dataType} selectedYear={nY} selectedMonth={nM} dollarRate={dollarRate} />
            </Box>
          </motion.div>
        </Box>
      )}
    </Box>
  );
};
