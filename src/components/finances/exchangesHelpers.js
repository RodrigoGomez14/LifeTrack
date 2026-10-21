// Helpers puros del módulo Exchange.

export const MONTH_NAMES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
];

export const formatARS = (n) =>
  `$ ${(n || 0).toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export const formatUSD = (n) =>
  `USD ${(n || 0).toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export const labelFromDate = (dateStr) => {
  if (!dateStr) return '';
  const today = new Date();
  const [d, m] = dateStr.split('/').map(Number);
  const todayStr = `${today.getDate()}/${today.getMonth() + 1}/${today.getFullYear()}`;
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  const yesterdayStr = `${yesterday.getDate()}/${yesterday.getMonth() + 1}/${yesterday.getFullYear()}`;
  if (dateStr === todayStr) return 'Hoy';
  if (dateStr === yesterdayStr) return 'Ayer';
  return `${d} ${MONTH_NAMES[m - 1].slice(0, 3).toLowerCase()}`;
};

export const groupByDate = (transactions) => {
  const map = new Map();
  transactions.forEach((tx) => {
    const key = tx.date || '?';
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(tx);
  });
  return Array.from(map.entries())
    .sort(([a], [b]) => {
      const [da, ma, ya] = a.split('/').map(Number);
      const [db, mb, yb] = b.split('/').map(Number);
      return new Date(yb, mb - 1, db) - new Date(ya, ma - 1, da);
    })
    .map(([date, txs]) => ({ date, transactions: txs }));
};

export const computeMonthData = (userData, year, month) => {
  const yearNode = userData?.exchanges?.[year];
  const raw = (yearNode?.months?.[month]) || { data: [], totalCompras: 0, totalVentas: 0 };
  const rawData = raw.data || [];
  const sorted = [...rawData].sort((a, b) => {
    const [da, ma, ya] = (a.date || '1/1/2000').split('/').map(Number);
    const [db, mb, yb] = (b.date || '1/1/2000').split('/').map(Number);
    return new Date(yb, mb - 1, db) - new Date(ya, ma - 1, da);
  });
  const netUSDCompras = rawData
    .filter((tx) => tx.operationType === 'Compra')
    .reduce((s, tx) => s + (tx.amountUSD || 0), 0);
  const netUSDVentas = rawData
    .filter((tx) => tx.operationType === 'Venta')
    .reduce((s, tx) => s + (tx.amountUSD || 0), 0);
  return {
    transactions: sorted,
    totalCompras: raw.totalCompras || 0,
    totalVentas: raw.totalVentas || 0,
    netUSDCompras,
    netUSDVentas,
    netUSD: netUSDCompras - netUSDVentas,
    dateGroups: groupByDate(sorted),
  };
};

const txARS = (tx) => tx.amountARS || tx.amount || 0;
const txUSD = (tx) => tx.amountUSD || 0;

/** Tasas promedio y volumen calculados desde las transacciones del mes. */
export const getExchangeStats = (monthData) => {
  const data = monthData || {};
  const transactions = data.transactions || [];
  const compras = transactions.filter((tx) => tx.operationType === 'Compra');
  const ventas = transactions.filter((tx) => tx.operationType === 'Venta');
  const sum = (arr, fn) => arr.reduce((total, tx) => total + fn(tx), 0);

  const compraARS = sum(compras, txARS);
  const compraUSD = sum(compras, txUSD);
  const ventaARS = sum(ventas, txARS);
  const ventaUSD = sum(ventas, txUSD);

  const totalARS = compraARS + ventaARS;
  const totalUSD = compraUSD + ventaUSD;
  const avgCompraRate = compraUSD > 0 ? compraARS / compraUSD : 0;
  const avgVentaRate = ventaUSD > 0 ? ventaARS / ventaUSD : 0;

  return {
    ...data,
    totalARS,
    totalUSD,
    avgRate: totalUSD > 0 ? totalARS / totalUSD : 0,
    avgCompraRate,
    avgVentaRate,
    spread: avgVentaRate - avgCompraRate,
  };
};
