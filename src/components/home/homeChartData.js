import { getMonthName, parseDate } from '../../utils';
import { getCategoryTotals, getMonthTotals } from '../../domain/finances/aggregate';
import {
  buildFutureCommitmentByMonth,
  extractActiveInstallments,
  getPaymentTotal,
} from '../finances/creditCardsHelpers';
import { getMonthFundTotals } from '../savings/savingsHelpers';

// Helpers puros del bloque "Análisis" de Home. Toda la agregación vive acá
// para que las cards solo se ocupen de dibujar y el dashboard no mezcle
// criterios distintos a los de Finanzas, Tarjetas y Ahorros.

const pad2 = (value) => String(value).padStart(2, '0');
const monthLabel = (year, month) => `${getMonthName(month).substring(0, 3)} ${String(year).slice(2)}`;
const daysInMonth = (year, month) => new Date(year, month, 0).getDate();
const monthKey = (year, month) => `${year}-${pad2(month)}`;

/** Últimos `count` meses, terminando en el mes actual. */
export const getLastMonths = (currentYear, currentMonth, count = 6) => {
  const months = [];
  for (let i = count - 1; i >= 0; i -= 1) {
    let month = currentMonth - i;
    let year = currentYear;
    while (month <= 0) {
      month += 12;
      year -= 1;
    }
    months.push({ year, month, label: monthLabel(year, month) });
  }
  return months;
};

/** Próximos `count` meses, empezando por el actual. */
export const getNextMonths = (currentYear, currentMonth, count = 6) => {
  const months = [];
  for (let i = 0; i < count; i += 1) {
    let month = currentMonth + i;
    let year = currentYear;
    while (month > 12) {
      month -= 12;
      year += 1;
    }
    months.push({ year, month, label: monthLabel(year, month) });
  }
  return months;
};

/** `count` meses consecutivos que terminan en el mes indicado. */
export const getMonthsEndingAt = (endYear, endMonth, count = 6) => (
  getLastMonths(endYear, endMonth, count)
);

const getArsTotal = (monthData, rate, today) =>
  getMonthTotals(monthData, { fallbackRate: rate, today }).ars;

/**
 * Flujo de los últimos N meses: ingresos, gastos, balance y tasa de ahorro.
 * El balance negativo se mantiene con signo para que el gráfico muestre los
 * meses en los que se gastó más de lo que ingresó.
 */
export const buildFlowMonths = ({
  finances,
  currentYear,
  currentMonth,
  rate,
  today,
  count = 6,
}) => getLastMonths(currentYear, currentMonth, count).map(({ year, month, label }) => {
  const income = getArsTotal(finances?.incomes?.[year]?.months?.[month], rate, today);
  const expense = getArsTotal(finances?.expenses?.[year]?.months?.[month], rate, today);
  return {
    label,
    income,
    expense,
    balance: income - expense,
  };
});

const isCardPaymentCategory = (name = '') => (
  /tarjeta/i.test(name) && /cr[eé]dito/i.test(name)
);

// El pago de la tarjeta se registra como un expense más. Si se suma junto a
// las compras, la categoría "Tarjetas de credito" queda duplicada y disparada.
// Para este gráfico se excluye y se reemplaza por los pagos reales.
const withoutCardPaymentExpenses = (monthData) => {
  if (!Array.isArray(monthData?.data)) return monthData;
  return {
    ...monthData,
    data: monthData.data.filter((tx) => (
      !tx?.creditCardPayment
      && !isCardPaymentCategory(tx?.category || '')
    )),
  };
};

// Los pagos se guardan con la key del período que se paga, pero el pago puede
// hacerse en otro mes. Para "Este mes" manda la fecha real del pago, no la key.
const getPaymentDateMonthKey = (payment, fallbackKey) => {
  const date = parseDate(payment?.paymentDate)
    || parseDate(payment?.dateISO)
    || parseDate(payment?.date);
  return date ? monthKey(date.getFullYear(), date.getMonth() + 1) : fallbackKey;
};

const buildCardPaymentsByMonth = (payments) => {
  const byMonth = new Map();
  Object.entries(payments || {}).forEach(([key, payment]) => {
    const total = getPaymentTotal(payment);
    if (total <= 0) return;
    const paidKey = getPaymentDateMonthKey(payment, key);
    byMonth.set(paidKey, (byMonth.get(paidKey) || 0) + total);
  });
  return byMonth;
};

/**
 * Gastos por categoría: mes en curso vs. promedio de los 3 meses anteriores.
 * Para las categorías comunes, los meses anteriores se cortan en el mismo día
 * del mes que hoy. "Tarjetas de credito" se calcula aparte con los últimos 3
 * pagos reales de tarjeta, sin contar el pago del mes en curso.
 */
export const buildCategoryComparison = ({
  finances,
  creditCardPayments,
  currentYear,
  currentMonth,
  rate,
  today,
  count = 3,
}) => {
  const currentData = finances?.expenses?.[currentYear]?.months?.[currentMonth];
  const currentTotals = getCategoryTotals(
    withoutCardPaymentExpenses(currentData),
    { fallbackRate: rate, today }
  ).sorted;
  const currentMap = new Map();
  currentTotals.forEach(([name, data]) => {
    if (!isCardPaymentCategory(name) && data.total > 0) {
      currentMap.set(name, data.total);
    }
  });

  const averageMap = new Map();
  const previousMonths = getLastMonths(currentYear, currentMonth, count + 1).slice(0, count);
  previousMonths.forEach(({ year, month }) => {
    const data = finances?.expenses?.[year]?.months?.[month];
    if (!data) return;
    const cutoff = new Date(
      year,
      month - 1,
      Math.min(today.getDate(), daysInMonth(year, month))
    );
    const totals = getCategoryTotals(
      withoutCardPaymentExpenses(data),
      { fallbackRate: rate, today: cutoff }
    ).sorted;
    totals.forEach(([name, value]) => {
      if (!isCardPaymentCategory(name) && value.total > 0) {
        averageMap.set(name, (averageMap.get(name) || 0) + value.total / count);
      }
    });
  });

  const names = new Set([...currentMap.keys(), ...averageMap.keys()]);
  const rows = [...names].map((name) => ({
    name,
    current: currentMap.get(name) || 0,
    average: averageMap.get(name) || 0,
  }));

  const paymentsByMonth = buildCardPaymentsByMonth(creditCardPayments);
  const currentKey = monthKey(currentYear, currentMonth);
  const currentCardPaid = paymentsByMonth.get(currentKey) || 0;

  // Últimos 3 meses con pago anteriores al mes en curso. Se saltean los meses
  // sin pago para que el promedio refleje los últimos 3 pagos reales.
  const previousCardPayments = [...paymentsByMonth.entries()]
    .filter(([key]) => key < currentKey)
    .sort(([a], [b]) => b.localeCompare(a))
    .slice(0, count)
    .map(([, value]) => value);

  const averageCardPaid = previousCardPayments.length > 0
    ? previousCardPayments.reduce((sum, value) => sum + value, 0) / previousCardPayments.length
    : 0;

  if (currentCardPaid > 0 || averageCardPaid > 0) {
    rows.push({
      name: 'Tarjetas de credito',
      current: currentCardPaid,
      average: averageCardPaid,
    });
  }

  // El top se ordena por el mayor valor entre el mes actual y el promedio.
  // Si se ordena solo por el mes actual, una categoría con promedio alto pero
  // sin gasto este mes (por ejemplo, el pago de tarjeta) termina escondida
  // dentro de "Otras" y agranda esa barra sin explicación.
  rows.sort((a, b) => {
    const weightA = Math.max(a.current, a.average);
    const weightB = Math.max(b.current, b.average);
    return (weightB - weightA) || (b.current - a.current);
  });

  const top = rows.slice(0, 6);
  const rest = rows.slice(6);
  if (rest.length > 0) {
    const current = rest.reduce((sum, row) => sum + row.current, 0);
    const average = rest.reduce((sum, row) => sum + row.average, 0);
    if (current > 0 || average > 0) top.push({ name: 'Otras', current, average });
  }

  return top;
};

const parseSavingsHistory = (history, valueKey) => Object.values(history || {})
  .map((entry) => {
    const date = parseDate(entry?.date);
    if (!date) return null;
    const raw = entry?.[valueKey];
    if (raw == null || raw === '') return null;
    const value = Number(raw);
    if (!Number.isFinite(value)) return null;
    return { ts: date.getTime(), value };
  })
  .filter(Boolean)
  .sort((a, b) => a.ts - b.ts);

const valueAt = (entries, endTs) => {
  let value = null;
  for (let i = 0; i < entries.length; i += 1) {
    if (entries[i].ts <= endTs) value = entries[i].value;
    else break;
  }
  return value;
};

/**
 * Saldo de ahorros en USD al cierre de cada mes. Si un mes no tuvo
 * movimientos se arrastra el último saldo conocido; si todavía no hay
 * historial, el punto queda en null para no dibujar una caída falsa a cero.
 * El mes actual usa el saldo vivo de la app, que es más preciso que el
 * último registro del historial.
 */
export const buildSavingsEvolution = ({
  savings,
  currentYear,
  currentMonth,
  currentUSD,
  count = 6,
}) => {
  const months = getLastMonths(currentYear, currentMonth, count);
  const usdEntries = parseSavingsHistory(savings?.amountUSDHistory, 'newTotal');
  const usd = [];

  months.forEach(({ year, month }, index) => {
    const isCurrentMonth = index === months.length - 1;
    const end = new Date(year, month - 1, daysInMonth(year, month), 23, 59, 59, 999).getTime();
    usd.push(
      isCurrentMonth && Number.isFinite(Number(currentUSD))
        ? Number(currentUSD)
        : valueAt(usdEntries, end)
    );
  });

  return { labels: months.map((month) => month.label), usd };
};

const DAY_MS = 24 * 60 * 60 * 1000;
const TRACE_DESCRIPTION_MAX = 46;

// Etiquetas legibles para el `source` técnico de los historiales viejos.
const TRACE_SOURCE_LABELS = {
  manualAdjustment: 'Ajuste manual',
  pendingCardInstallment: 'Pago de cuota',
  creditCardPayment: 'Pago de tarjeta',
  fundTransfer: 'Movimiento de fondo',
  exchange: 'Cambio de divisas',
  refund: 'Devolución',
};

const getTraceDescription = (entry) => {
  const explicit = String(entry.description || '').trim();
  if (explicit) return explicit.slice(0, TRACE_DESCRIPTION_MAX);

  if (entry.operationType === 'Compra') return 'Compra de dólares';
  if (entry.operationType === 'Venta') return 'Venta de dólares';
  return TRACE_SOURCE_LABELS[entry.source] || '';
};

const parseTraceEntry = (id, entry) => {
  if (!entry || typeof entry !== 'object') return null;

  const parsedDate = parseDate(entry.dateISO || entry.date);
  if (!parsedDate) return null;

  const amount = Number(entry.amount);
  const balance = Number(entry.newTotal);
  const hasAmount = entry.amount !== undefined && entry.amount !== null && entry.amount !== ''
    && Number.isFinite(amount);
  const hasBalance = entry.newTotal !== undefined && entry.newTotal !== null && entry.newTotal !== ''
    && Number.isFinite(balance);

  if (!hasAmount && !hasBalance) return null;

  return {
    id,
    ts: parsedDate.getTime(),
    date: parsedDate,
    amount: hasAmount ? amount : null,
    balance: hasBalance ? balance : null,
    description: getTraceDescription(entry),
    source: entry.source || '',
  };
};

// Ordena los movimientos del mismo día por la cadena de saldos, no por la key
// de Firebase: dos keys generadas en el mismo milisegundo pueden quedar en
// orden inverso y hacer que la línea "vuelva atrás" dentro del día.
const reorderByBalanceChain = (entries) => {
  if (entries.length < 2) return entries;
  if (entries.some((entry) => !Number.isFinite(entry.amount) || !Number.isFinite(entry.balance))) {
    return entries;
  }

  const groups = new Map();
  entries.forEach((entry) => {
    const date = entry.date instanceof Date ? entry.date : new Date(entry.ts);
    const key = `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(entry);
  });

  const ordered = [];
  let previousBalance = null;

  groups.forEach((group) => {
    const remaining = [...group];
    const chain = [];
    let balance = previousBalance;

    if (balance == null) {
      const balances = new Set(remaining.map((entry) => entry.balance));
      const candidates = remaining.filter(
        (entry) => !balances.has(entry.balance - entry.amount)
      );
      balance = candidates.length === 1
        ? candidates[0].balance - candidates[0].amount
        : remaining[0].balance - remaining[0].amount;
    }

    while (remaining.length > 0) {
      let index = -1;
      for (let i = 0; i < remaining.length; i += 1) {
        const entry = remaining[i];
        if (Math.abs((entry.balance - entry.amount) - balance) < 0.01) {
          index = i;
          break;
        }
      }
      if (index === -1) break;
      const [entry] = remaining.splice(index, 1);
      chain.push(entry);
      balance = entry.balance;
    }

    // Si la cadena se corta, el resto queda en el orden original para no
    // perder movimientos.
    if (remaining.length > 0) {
      chain.push(...remaining);
      balance = chain[chain.length - 1].balance;
    }

    ordered.push(...chain);
    previousBalance = balance;
  });

  return ordered;
};

const formatTraceDay = (date) => {
  const day = `${pad2(date.getDate())}/${pad2(date.getMonth() + 1)}`;
  return date.getFullYear() === new Date().getFullYear()
    ? day
    : `${day}/${String(date.getFullYear()).slice(2)}`;
};

/**
 * Traza de ahorros en ARS movimiento por movimiento. Cada entrada del
 * historial ya guarda el monto del movimiento (`amount`) y el saldo que queda
 * después (`newTotal`); acá se ordenan, se completa el saldo si falta y se
 * agrega un punto de apertura para que la primera caída no parezca aislada.
 *
 * El último punto usa el saldo vivo de la app: si el historial quedó atrás
 * (por ejemplo, por un ajuste manual viejo), el gráfico igual termina en el
 * número que muestra el KPI de Home. `days` recorta la ventana (Home usa 90
 * días) y `count` limita la cantidad de movimientos para tests o vistas fijas.
 */
export const buildSavingsArsTrace = ({
  savings,
  currentARS,
  days = 0,
  count = 0,
  now = new Date(),
} = {}) => {
  const entries = Object.entries(savings?.amountARSHistory || {})
    .map(([id, entry]) => parseTraceEntry(id, entry))
    .filter(Boolean)
    .sort((a, b) => (a.ts - b.ts) || a.id.localeCompare(b.id));

  // Completar balances faltantes (datos viejos) con el saldo anterior + monto.
  let running = null;
  entries.forEach((entry) => {
    if (entry.balance == null) {
      entry.balance = running == null ? (entry.amount || 0) : running + (entry.amount || 0);
    }
    running = entry.balance;
  });

  // Si falta el monto, reconstruirlo con la diferencia entre saldos.
  entries.forEach((entry, index) => {
    if (entry.amount == null) {
      entry.amount = index > 0 ? entry.balance - entries[index - 1].balance : null;
    }
  });

  const canUseBalanceChain = entries.every(
    (entry) => Number.isFinite(entry.amount) && Number.isFinite(entry.balance)
  );
  const orderedEntries = canUseBalanceChain
    ? reorderByBalanceChain(entries)
    : entries;

  const reference = now instanceof Date ? now : new Date(now);
  let windowStartTs = null;
  let windowEndTs = null;
  if (days > 0) {
    const start = new Date(reference);
    start.setHours(0, 0, 0, 0);
    start.setDate(start.getDate() - (days - 1));
    windowStartTs = start.getTime();

    const end = new Date(reference);
    end.setHours(23, 59, 59, 999);
    windowEndTs = end.getTime();
  }

  const liveBalance = Number(currentARS);
  if (Number.isFinite(liveBalance) && (orderedEntries.length > 0 || Math.abs(liveBalance) > 0.005)) {
    const last = orderedEntries[orderedEntries.length - 1];
    const lastBalance = last ? last.balance : null;
    if (lastBalance == null || Math.abs(lastBalance - liveBalance) > 0.005) {
      const today = new Date(reference);
      today.setHours(0, 0, 0, 0);
      orderedEntries.push({
        id: '__current__',
        ts: today.getTime(),
        date: today,
        amount: lastBalance == null ? liveBalance : liveBalance - lastBalance,
        balance: liveBalance,
        description: 'Saldo actual',
        isCurrent: true,
      });
    }
  }

  if (orderedEntries.length === 0) {
    return { entries: [], total: 0, truncated: false, windowStartTs, windowEndTs };
  }

  const total = orderedEntries.length;
  let visible = orderedEntries;

  if (windowStartTs != null) {
    visible = orderedEntries.filter((entry) => entry.ts >= windowStartTs);
  }

  if (count > 0) visible = visible.slice(-count);
  if (visible.length === 0) {
    return { entries: [], total, truncated: total > 0, windowStartTs, windowEndTs };
  }

  const first = visible[0];

  // Punto previo al primero visible: así el primer movimiento arranca desde el
  // saldo que había antes y no desde cero. Con ventana fija arranca al inicio
  // de la ventana, para que el zoom tenga un eje de tiempo completo.
  const openingTs = windowStartTs != null ? windowStartTs : first.ts - DAY_MS;
  const opening = {
    id: '__opening__',
    date: new Date(openingTs),
    ts: openingTs,
    amount: null,
    balance: (Number(first.balance) || 0) - (Number(first.amount) || 0),
    description: 'Saldo previo',
    isOpening: true,
  };

  const rows = [opening, ...visible].map((entry) => ({
    ...entry,
    label: entry.isOpening
      ? 'Saldo previo'
      : entry.isCurrent
        ? 'Hoy · Saldo actual'
        : [formatTraceDay(entry.date), entry.description].filter(Boolean).join(' · '),
  }));

  return {
    entries: rows,
    total,
    truncated: total > visible.length,
    windowStartTs,
    windowEndTs,
  };
};

/**
 * Pagos y cuotas pendientes de tarjeta. La ventana termina en el último mes
 * que tiene una cuota futura y muestra los `count` meses anteriores a ese
 * cierre. Los meses ya pagados se completan con el pago real para que no
 * queden vacíos.
 */
export const buildFutureCardCommitments = ({
  creditCards,
  creditCardPayments,
  today,
  count = 6,
}) => {
  const cardIds = Object.keys(creditCards || {}).filter((key) => key !== 'transactions');
  const activeInstallments = [];
  cardIds.forEach((id) => {
    const transactions = creditCards?.transactions?.[id];
    if (transactions) {
      activeInstallments.push(...extractActiveInstallments(transactions, today));
    }
  });

  const byMonth = buildFutureCommitmentByMonth(activeInstallments);
  if (byMonth.length === 0) return [];

  const pendingByMonth = new Map(byMonth.map((item) => [item.key, item.total]));
  const lastMonth = byMonth[byMonth.length - 1];
  const [endYear, endMonth] = lastMonth.key.split('-').map(Number);

  return getMonthsEndingAt(endYear, endMonth, count).map(({ year, month, label }) => {
    const key = monthKey(year, month);
    const pending = pendingByMonth.get(key) || 0;

    // El registro global manda. Si falta, se reconstruye sumando los pagos
    // guardados en cada tarjeta (datos viejos).
    const paidFromCards = cardIds.reduce((sum, id) => (
      sum + getPaymentTotal(creditCards?.[id]?.payments?.[key])
    ), 0);
    const paid = getPaymentTotal(creditCardPayments?.[key]) || paidFromCards;

    return { label, paid, pending };
  });
};

/** Aportes y retiros de todos los fondos, mes a mes. */
export const buildFundsFlow = ({
  savingsFunds,
  currentYear,
  currentMonth,
  count = 6,
}) => {
  const funds = Object.entries(savingsFunds || {}).map(([id, fund]) => ({ id, ...fund }));

  return getLastMonths(currentYear, currentMonth, count).map(({ year, month, label }) => {
    const stats = getMonthFundTotals(funds, year, month);
    return {
      label,
      deposits: stats.deposits,
      withdrawals: stats.withdrawals,
    };
  });
};




