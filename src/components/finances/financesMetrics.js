// Cálculos compartidos por la vista mobile y la desktop de Finanzas.

const daysInMonth = (year, month) => new Date(year, month, 0).getDate();

const todayIfCurrent = (year, month) => {
  const t = new Date();
  if (year === t.getFullYear() && month === t.getMonth() + 1) return t.getDate();
  return daysInMonth(year, month);
};

export const getMonthTotal = (monthlyData) =>
  monthlyData
    ? Object.values(monthlyData.categoryData || {}).reduce((sum, cat) => sum + cat.total, 0)
    : 0;

export const getMonthTransactionCount = (monthlyData) =>
  monthlyData?.data
    ? monthlyData.data.filter(
        (t) => !t.hiddenFromList && !t.excludeFromTotal && !t.isFutureTransaction
      ).length
    : 0;

/**
 * KPIs del mes: total, USD, transacciones, promedio diario, variación vs mes
 * anterior y top 3 categorías. Misma lógica que usaba FinancesMonthSummary.
 */
export const getMonthKpis = ({
  monthlyData,
  monthlyTrendsData,
  dataType,
  selectedYear,
  selectedMonth,
  dollarRate,
  userData,
}) => {
  const isExpense = dataType === 'expenses';
  const total = getMonthTotal(monthlyData);
  const totalUSD = total / (dollarRate?.venta || 1);
  const txCount = getMonthTransactionCount(monthlyData);

  const days = Math.max(1, todayIfCurrent(selectedYear, selectedMonth));
  const avgPerDay = total / days;

  // Vs mes anterior — proporcional al mismo día del mes.
  const prevIndex = selectedMonth - 2;
  let prevAmount = 0;
  if (prevIndex >= 0) {
    const arr = isExpense ? monthlyTrendsData?.expenses : monthlyTrendsData?.incomes;
    prevAmount = arr?.[prevIndex] || 0;
  }

  const now = new Date();
  const isCurrentMonth = selectedYear === now.getFullYear() && selectedMonth === now.getMonth() + 1;
  if (isCurrentMonth && prevAmount > 0) {
    const dayOfMonth = now.getDate();
    const pM = selectedMonth === 1 ? 12 : selectedMonth - 1;
    const pY = selectedMonth === 1 ? selectedYear - 1 : selectedYear;
    const pMonthData = userData?.finances?.[dataType]?.[pY]?.months?.[pM];
    if (pMonthData?.data && Array.isArray(pMonthData.data)) {
      prevAmount = pMonthData.data
        .filter((tx) => {
          if (!tx.date || tx.excludeFromTotal) return false;
          const parts = tx.date.split('/').map(Number);
          return parts.length === 3 && parts[0] <= dayOfMonth;
        })
        .reduce((s, tx) => s + (tx.amount || 0) - (tx.refundAmount || 0), 0);
    }
  }

  const percentChange = prevAmount > 0 ? ((total - prevAmount) / prevAmount) * 100 : null;
  const topCategories = (monthlyData?.sortedCategories || []).slice(0, 3);

  return { total, totalUSD, txCount, avgPerDay, percentChange, topCategories, prevAmount, days };
};
