import { parseDate } from '../../utils';

// Reglas únicas de visibilidad y conversión de movimientos.
// Las vistas (Home, Finanzas, Perfil) deben usar estos helpers para que un
// mismo mes no muestre números distintos según la pantalla.

const startOfToday = () => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return today;
};

export const isTransactionVisible = (
  tx,
  { includeHidden = false, includeFuture = false, today = startOfToday() } = {}
) => {
  if (!tx) return false;
  if (!includeHidden && (tx.hiddenFromList || tx.excludeFromTotal)) return false;

  if (!includeFuture && today) {
    const txDate = parseDate(tx.dateISO || tx.date);
    if (txDate && txDate > today) return false;
  }

  return true;
};

// Algunos registros viejos no tienen `currency` pero sí `amountUSD` y amount 0.
const isUsdTransaction = (tx) => (
  tx.currency === 'USD'
  || (!tx.currency && !Number(tx.amount) && tx.amountUSD != null)
);

// Monto en ARS. Los movimientos en USD se convierten con el valor del dólar
// guardado en la transacción (o con la cotización actual como fallback).
export const getTransactionArs = (tx, fallbackRate = 1) => {
  if (!tx) return 0;

  const rate = Number(tx.valorUSD) || Number(fallbackRate) || 1;
  const refund = Number(tx.refundAmount) || 0;
  const base = isUsdTransaction(tx)
    ? (Number(tx.amountUSD) || 0) * rate
    : (Number(tx.amount) || 0);

  return base - refund;
};

// Monto en USD. Para ARS se usa el valor del dólar de la transacción; los
// refunds actuales son en ARS, así que se convierten a USD.
export const getTransactionUsd = (tx, fallbackRate = 1) => {
  if (!tx) return 0;

  const rate = Number(tx.valorUSD) || Number(fallbackRate) || 1;
  const refund = Number(tx.refundAmount) || 0;

  if (isUsdTransaction(tx)) return Number(tx.amountUSD) || 0;
  return (Number(tx.amount) || 0) / rate - refund / rate;
};

export const getMonthTransactions = (monthData) => (
  Array.isArray(monthData?.data) ? monthData.data : []
);

export const getVisibleTransactions = (monthData, options = {}) =>
  getMonthTransactions(monthData).filter((tx) => isTransactionVisible(tx, options));

export const getMonthTotals = (monthData, { fallbackRate = 1, ...options } = {}) => {
  const transactions = getVisibleTransactions(monthData, options);
  const ars = transactions.reduce((sum, tx) => sum + getTransactionArs(tx, fallbackRate), 0);
  const usd = transactions.reduce((sum, tx) => sum + getTransactionUsd(tx, fallbackRate), 0);

  return { ars, usd, count: transactions.length, transactions };
};

// Devuelve categoryData listo para FinancesMonthSummary/Desktop y la lista
// ordenada de mayor a menor. `total` y los subtotales están en ARS.
export const getCategoryTotals = (monthData, { fallbackRate = 1, ...options } = {}) => {
  const categoryData = {};

  getVisibleTransactions(monthData, options).forEach((tx) => {
    const category = tx.category || 'Sin categoria';
    if (!categoryData[category]) {
      categoryData[category] = { total: 0, percentage: 0, subcategories: {} };
    }

    const amount = getTransactionArs(tx, fallbackRate);
    categoryData[category].total += amount;

    if (tx.subcategory) {
      categoryData[category].subcategories[tx.subcategory] = (
        categoryData[category].subcategories[tx.subcategory] || 0
      ) + amount;
    }
  });

  const total = Object.values(categoryData).reduce((sum, category) => sum + category.total, 0);
  Object.keys(categoryData).forEach((category) => {
    categoryData[category].percentage = total > 0
      ? (categoryData[category].total / total) * 100
      : 0;
  });

  return {
    categoryData,
    sorted: Object.entries(categoryData).sort(([, a], [, b]) => b.total - a.total),
    total,
  };
};
