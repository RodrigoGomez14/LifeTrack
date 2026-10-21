import { formatAmount } from '../../utils';

// Helpers puros del módulo Ahorros.

const MONTH_NAMES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
];

export const formatFundAmount = (v) => {
  const formatted = formatAmount(v || 0);
  return formatted.startsWith('$') ? formatted : `$ ${formatted}`;
};

export const parseFundDate = (dateString) => {
  if (!dateString) return new Date(0);
  if (dateString instanceof Date) return dateString;
  const parts = dateString.split('/');
  if (parts.length === 3) {
    return new Date(parseInt(parts[2], 10), parseInt(parts[1], 10) - 1, parseInt(parts[0], 10));
  }
  return new Date(dateString);
};

export const formatFundDate = (dateString) => {
  const date = parseFundDate(dateString);
  if (!date || date.getTime() === 0) return '—';
  return `${date.getDate()} ${MONTH_NAMES[date.getMonth()].slice(0, 3).toLowerCase()}`;
};

export const getFundProgress = (fund) => {
  if (!fund?.target || fund.target <= 0) return 0;
  return Math.min(100, ((fund.balance || 0) / fund.target) * 100);
};

export const getFundMonthStats = (fund, year, month) => {
  let totalDeposits = 0;
  let totalWithdrawals = 0;
  let depositCount = 0;
  let withdrawalCount = 0;

  Object.values(fund?.history || {}).forEach((tx) => {
    const date = parseFundDate(tx.date);
    if (date.getFullYear() === year && date.getMonth() + 1 === month) {
      if (tx.type === 'deposit') {
        totalDeposits += tx.amount || 0;
        depositCount++;
      } else {
        totalWithdrawals += tx.amount || 0;
        withdrawalCount++;
      }
    }
  });

  return {
    totalDeposits,
    totalWithdrawals,
    depositCount,
    withdrawalCount,
    count: depositCount + withdrawalCount,
  };
};

/** Depósitos y retiros del mes sumando el historial de todos los fondos. */
export const getMonthFundTotals = (funds, year, month) => (
  (funds || []).reduce((acc, fund) => {
    const stats = getFundMonthStats(fund, year, month);
    return {
      deposits: acc.deposits + stats.totalDeposits,
      withdrawals: acc.withdrawals + stats.totalWithdrawals,
      count: acc.count + stats.count,
    };
  }, { deposits: 0, withdrawals: 0, count: 0 })
);

export const getFundChartData = (fund, year, month) => {
  const daily = {};

  Object.values(fund?.history || {}).forEach((tx) => {
    if (!tx.date) return;
    const date = parseFundDate(tx.date);
    if (date.getFullYear() === year && date.getMonth() + 1 === month) {
      daily[tx.date] = tx.newTotal || 0;
    }
  });

  const sorted = Object.keys(daily).sort((a, b) => parseFundDate(a) - parseFundDate(b));
  return { chartLabels: sorted, chartData: sorted.map((key) => daily[key]) };
};

export const getFundTransactions = (fund, year, month) => (
  Object.entries(fund?.history || {})
    .filter(([, tx]) => {
      const date = parseFundDate(tx.date);
      return date.getFullYear() === year && date.getMonth() + 1 === month;
    })
    .sort((a, b) => {
      const da = parseFundDate(a[1].date);
      const db = parseFundDate(b[1].date);
      if (db.getTime() !== da.getTime()) return db.getTime() - da.getTime();
      return (b[1].timestamp || 0) - (a[1].timestamp || 0);
    })
    .map(([id, tx]) => ({ id, ...tx }))
);

export const groupFundTransactionsByDate = (transactions) => {
  const groups = new Map();

  (transactions || []).forEach((tx) => {
    const date = parseFundDate(tx.date);
    const key = `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;
    if (!groups.has(key)) groups.set(key, { date, items: [] });
    groups.get(key).items.push(tx);
  });

  return Array.from(groups.values());
};
