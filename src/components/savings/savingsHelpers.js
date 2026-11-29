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

// Balance que había antes de una transacción. `amount` siempre es positivo;
// el tipo define el signo del movimiento.
const getBalanceBeforeTransaction = (tx) => {
  if (tx?.newTotal === undefined || tx?.newTotal === null) return 0;
  const amount = tx.amount || 0;
  return tx.type === 'deposit' ? tx.newTotal - amount : tx.newTotal + amount;
};

const formatChartDate = (date) => {
  const d = String(date.getDate()).padStart(2, '0');
  const m = String(date.getMonth() + 1).padStart(2, '0');
  return `${d}/${m}/${date.getFullYear()}`;
};

export const getFundChartData = (fund, year, month) => {
  const monthly = Object.values(fund?.history || {})
    .filter((tx) => {
      if (!tx?.date) return false;
      const date = parseFundDate(tx.date);
      return date.getFullYear() === year && date.getMonth() + 1 === month;
    })
    .sort((a, b) => {
      const da = parseFundDate(a.date);
      const db = parseFundDate(b.date);
      if (da.getTime() !== db.getTime()) return da.getTime() - db.getTime();
      return (a.timestamp || 0) - (b.timestamp || 0);
    });

  if (monthly.length === 0) return { chartLabels: [], chartData: [] };

  // La serie arranca con el saldo previo al primer movimiento del mes. Sin
  // este punto el gráfico empieza en el primer `newTotal`: si el fondo venía
  // de $0 y después hubo un retiro, parecía que sólo bajó durante el mes.
  const firstDate = parseFundDate(monthly[0].date);
  // Si el primer movimiento es el día 1, el punto de apertura va al último día
  // del mes anterior para no repetir la misma etiqueta.
  const openingDate = firstDate.getDate() === 1
    ? new Date(year, month - 1, 0)
    : new Date(year, month - 1, 1);

  // Consolidar por fecha: si hubo varios movimientos el mismo día, queda el
  // saldo del último.
  const daily = new Map();
  monthly.forEach((tx) => {
    daily.set(tx.date, tx.newTotal ?? 0);
  });

  const labels = Array.from(daily.keys())
    .sort((a, b) => parseFundDate(a) - parseFundDate(b));

  return {
    chartLabels: [formatChartDate(openingDate), ...labels],
    chartData: [
      getBalanceBeforeTransaction(monthly[0]),
      ...labels.map((key) => daily.get(key)),
    ],
  };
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
