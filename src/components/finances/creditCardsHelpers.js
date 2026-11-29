// Helpers puros para el módulo de tarjetas de crédito.
// No dependen de hooks, theme ni state de React.

import { getMonthName, parseDate, toISODate } from '../../utils';

const DAYS_SHORT = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const DAYS_ES = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];

// Identifica el tipo visual de tarjeta a partir del nombre.
export function getCardType(name = '') {
  const lower = name.toLowerCase();
  if (lower.includes('visa')) return 'visa';
  if (lower.includes('master')) return 'mastercard';
  return 'credit-card';
}

export function getCardGradient(cardType) {
  if (cardType === 'visa') return 'linear-gradient(135deg, #1a237e 0%, #303f9f 100%)';
  if (cardType === 'mastercard') return 'linear-gradient(135deg, #b71c1c 0%, #e53935 100%)';
  return 'linear-gradient(135deg, #455a64 0%, #78909c 100%)';
}

export function getCardLabel(cardType) {
  if (cardType === 'visa') return 'VISA';
  if (cardType === 'mastercard') return 'MASTER';
  return 'CARD';
}

// Quita el sufijo "- Cuota XX/YY" de una descripción para obtener la descripción base
// de una compra a cuotas. Las cuotas comparten esta base.
export function stripInstallmentSuffix(description = '') {
  return description.replace(/\s*-\s*Cuota\s+\d+\/\d+\s*$/i, '').trim();
}

// Extrae las compras a cuotas activas (con cuotas pendientes) de una tarjeta.
// Una compra a cuotas se identifica por description base + installments + monto por cuota.
// Devuelve [{description, category, installments, installmentAmount, paid, remaining, totalRemaining, futureDates}].
export function extractActiveInstallments(cardTransactions, today = new Date()) {
  if (!cardTransactions) return [];
  const groups = new Map();

  Object.values(cardTransactions).forEach((tx) => {
    if (!tx.installments || tx.installments < 2) return;
    const baseDesc = stripInstallmentSuffix(tx.description || '');
    // Los consumos en USD guardan el monto de la cuota en `amountUSD`; para
    // agrupar y sumar el compromiso futuro se pasa todo a ARS con el valor
    // del dólar de la compra (o el de la transacción más nueva como fallback).
    const amountArs = tx.currency === 'USD'
      ? (Number(tx.amountUSD) || 0) * (Number(tx.valorUSD) || 1)
      : (Number(tx.amount) || 0);
    const amountKey = Math.round(amountArs * 100);
    const key = `${baseDesc}|${tx.installments}|${amountKey}`;
    if (!groups.has(key)) {
      groups.set(key, {
        description: baseDesc || '(sin descripción)',
        category: tx.category,
        subcategory: tx.subcategory,
        installments: tx.installments,
        installmentAmount: amountArs,
        items: [],
      });
    }
    groups.get(key).items.push({ ...tx, _date: parseDate(tx.date) });
  });

  const todayTime = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();

  return Array.from(groups.values())
    .map((g) => {
      const paid = g.items.filter((it) => {
        if (!it._date) return false;
        const t = new Date(it._date.getFullYear(), it._date.getMonth(), it._date.getDate()).getTime();
        return t <= todayTime;
      }).length;
      const remaining = Math.max(0, g.installments - paid);
      return {
        description: g.description,
        category: g.category,
        subcategory: g.subcategory,
        installments: g.installments,
        installmentAmount: g.installmentAmount,
        paid,
        remaining,
        totalRemaining: g.installmentAmount * remaining,
        futureDates: g.items
          .filter((it) => it._date && new Date(it._date.getFullYear(), it._date.getMonth(), it._date.getDate()).getTime() > todayTime)
          .map((it) => it._date),
      };
    })
    .filter((g) => g.remaining > 0)
    .sort((a, b) => b.totalRemaining - a.totalRemaining);
}

// Devuelve las cuotas de pago de tarjeta que todavía no impactaron en ahorros.
// Se leen de los gastos agrupados que arma App.js (finances.expenses[year].months[m].data)
// y se ordenan por fecha de pago programada. `_key` permite accionar sobre el gasto.
export function extractPendingPayments(finances) {
  const pending = [];
  const years = finances?.expenses || {};

  Object.keys(years).forEach((year) => {
    const months = years[year]?.months || {};
    Object.keys(months).forEach((month) => {
      const data = months[month]?.data;
      if (!Array.isArray(data)) return;
      data.forEach((tx) => {
        if (!tx?.pendingImpact) return;
        pending.push({ ...tx, pendingDate: parseDate(tx.date) });
      });
    });
  });

  return pending.sort(
    (a, b) => (a.pendingDate?.getTime() || 0) - (b.pendingDate?.getTime() || 0)
  );
}

// Fecha corta para mostrar la programación de una cuota pendiente: "Vie 23 oct".
export function formatPendingDate(value) {
  const date = value instanceof Date ? value : parseDate(value);
  if (!date) return '';
  return `${DAYS_SHORT[date.getDay()]} ${date.getDate()} ${getMonthName(date.getMonth() + 1).substring(0, 3)}`;
}

// Total real de un pago registrado. Prioridad:
//   1. totalPaid (dato explícito del wizard)
//   2. suma de paymentAmounts (la fuente de verdad de las cuotas)
//   3. amount (compatibilidad con registros viejos)
// Nunca usa cardDetails: esos montos son el saldo de cada tarjeta, no el total pagado.
export function getPaymentTotal(paymentRecord) {
  if (!paymentRecord) return 0;
  if (typeof paymentRecord.totalPaid === 'number') return paymentRecord.totalPaid;
  if (Array.isArray(paymentRecord.paymentAmounts)) {
    const total = paymentRecord.paymentAmounts.reduce(
      (sum, amount) => sum + (Number(amount) || 0),
      0
    );
    if (total > 0) return total;
  }
  return Number(paymentRecord.amount) || 0;
}

// Agrupa cuotas futuras de una tarjeta por mes (YYYY-MM) y devuelve [{key, label, total}]
// ordenado cronológicamente. Acepta el array devuelto por extractActiveInstallments.
export function buildFutureCommitmentByMonth(activeInstallments) {
  const monthMap = new Map(); // key YYYY-MM → total
  activeInstallments.forEach((g) => {
    g.futureDates.forEach((d) => {
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      monthMap.set(key, (monthMap.get(key) || 0) + g.installmentAmount);
    });
  });

  const months = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
  return Array.from(monthMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, total]) => {
      const [y, m] = key.split('-').map(Number);
      return { key, label: `${months[m - 1]} ${String(y).slice(2)}`, total };
    });
}

// True si el mes/año dado está más allá del límite de N meses futuros desde hoy.
export function isBeyondFutureLimit(year, month, limitMonths = 1) {
  const today = new Date();
  const currentMonth = today.getMonth() + 1;
  const currentYear = today.getFullYear();

  let limitMonth = currentMonth + limitMonths;
  let limitYear = currentYear;

  if (limitMonth > 12) {
    limitYear += Math.floor(limitMonth / 12);
    limitMonth = limitMonth % 12;
    if (limitMonth === 0) {
      limitMonth = 12;
      limitYear--;
    }
  }

  if (year > limitYear) return true;
  if (year < limitYear) return false;
  return month > limitMonth;
}

// True si el año/mes seleccionado está en el futuro respecto al mes actual.
export function isFutureMonth(year, month) {
  const today = new Date();
  const currentMonth = today.getMonth() + 1;
  const currentYear = today.getFullYear();

  if (year > currentYear) return true;
  if (year === currentYear && month > currentMonth) return true;
  return false;
}

// True si una fecha está más allá del límite permitido (1 mes futuro por defecto).
// Las fechas pasadas (<=hoy) nunca son "más allá del límite".
export function isDateBeyondLimit(date, limitMonths = 1) {
  const checkDate = date instanceof Date ? date : new Date(date);
  const today = new Date();
  if (checkDate <= today) return false;

  const checkMonth = checkDate.getMonth() + 1;
  const checkYear = checkDate.getFullYear();

  return isBeyondFutureLimit(checkYear, checkMonth, limitMonths);
}

// Divide un pago en cuotas exactas (en centavos) para que la suma no pierda
// plata por redondeo. Los centavos sobrantes van a las primeras cuotas.
export function buildInstallmentAmounts(total, count) {
  if (!count || count < 1) return [];
  const cents = Math.round((Number(total) || 0) * 100);
  const base = Math.floor(cents / count);
  const remainder = cents - base * count;
  return Array.from({ length: count }, (_, index) => {
    const value = (base + (index < remainder ? 1 : 0)) / 100;
    return String(value).replace('.', ',');
  });
}

// Si el fondo supera el monto de la cuota 1, la cuota 1 pasa a ser el monto
// del fondo y el resto a pagar se reparte entre las cuotas que faltan. Si el
// fondo no supera la cuota 1, las cuotas quedan como estaban.
export function applyFundToInstallments(installmentAmounts, total, fundAmount) {
  const amounts = (installmentAmounts || []).map((amount) => Number(amount) || 0);
  const count = amounts.length;
  if (count <= 1) return amounts;

  const fund = Math.min(
    Math.round((Number(fundAmount) || 0) * 100) / 100,
    Number(total) || 0
  );
  const firstAmount = amounts[0] || 0;
  if (fund <= firstAmount + 0.005) return amounts;

  const remainingTotal = Math.max(0, (Number(total) || 0) - fund);
  const remaining = buildInstallmentAmounts(remainingTotal, count - 1)
    .map((amount) => Number(String(amount).replace(',', '.')) || 0);

  return [fund, ...remaining];
}

// Devuelve los próximos N viernes empezando desde el viernes siguiente a hoy.
export function calculateNextFridays(count) {
  const fridays = [];
  const today = new Date();
  let nextFriday = new Date(today);

  while (nextFriday.getDay() !== 5) {
    nextFriday.setDate(nextFriday.getDate() + 1);
  }

  fridays.push(new Date(nextFriday));

  for (let i = 1; i < count; i++) {
    const newFriday = new Date(fridays[i - 1]);
    newFriday.setDate(newFriday.getDate() + 7);
    fridays.push(newFriday);
  }

  return fridays;
}

// Devuelve el mes anterior al dado (1-12) y su año.
export function getPreviousMonth(year, month) {
  if (month === 1) return { year: year - 1, month: 12 };
  return { year, month: month - 1 };
}

// True si el mes/año seleccionado coincide con el mes calendario inmediatamente anterior al actual.
export function isPreviousCalendarMonth(year, month) {
  const today = new Date();
  const { year: prevYear, month: prevMonth } = getPreviousMonth(
    today.getFullYear(),
    today.getMonth() + 1
  );
  return year === prevYear && month === prevMonth;
}

const pad2 = (n) => String(n).padStart(2, '0');

const daysInMonth = (year, month) => new Date(year, month, 0).getDate();

// Evita que un día 31 en un mes de 30 (o febrero) corra al mes siguiente.
const clampDay = (year, month, day) => Math.min(Math.max(1, Number(day) || 1), daysInMonth(year, month));

// ── Fuente única de las fechas de un período ────────────────────────────────
// Devuelve cierre y vencimiento (Date), sus versiones ISO y las etiquetas ya
// formateadas. Es lo que consumen Home, /tarjetas y los dashboards desktop: si
// el criterio cambia, cambia en un solo lugar.
// Orden de resolución:
//   cierre  → fecha configurada → defaultClosingDay → último día del mes
//   vence   → fecha configurada → defaultDueDay (mes siguiente si dueDay <= cierre) → día 25
export function getCardMonthDates(card, year, month) {
  const monthKey = `${year}-${pad2(month)}`;
  const configured = card?.dates?.[monthKey] || {};

  const closingDate =
    parseDate(configured.closingDate) ||
    new Date(
      year,
      month - 1,
      card?.defaultClosingDay ? clampDay(year, month, card.defaultClosingDay) : daysInMonth(year, month)
    );

  const dueDayDefault = card?.defaultDueDay || 25;
  const dueMonthDate = new Date(
    closingDate.getFullYear(),
    closingDate.getMonth() + (dueDayDefault <= closingDate.getDate() ? 1 : 0),
    1
  );
  const dueDate =
    parseDate(configured.dueDate) ||
    new Date(
      dueMonthDate.getFullYear(),
      dueMonthDate.getMonth(),
      clampDay(dueMonthDate.getFullYear(), dueMonthDate.getMonth() + 1, dueDayDefault)
    );

  // Formato compacto usado en KPIs y tarjetas: "Lun 1/12".
  const shortLabel = (d) =>
    `${DAYS_SHORT[d.getDay()]} ${d.getDate()}/${d.getMonth() + 1}`;
  const longLabel = (d) =>
    `${DAYS_ES[d.getDay()]} ${d.getDate()} de ${getMonthName(d.getMonth() + 1)} de ${d.getFullYear()}`;

  return {
    monthKey,
    closingDate,
    dueDate,
    closingDay: closingDate.getDate(),
    closingMonth: closingDate.getMonth() + 1,
    closingYear: closingDate.getFullYear(),
    dueDay: dueDate.getDate(),
    dueMonth: dueDate.getMonth() + 1,
    dueYear: dueDate.getFullYear(),
    closingISO: toISODate(closingDate),
    dueISO: toISODate(dueDate),
    closingLabelShort: shortLabel(closingDate),
    dueLabelShort: shortLabel(dueDate),
    closingLabel: longLabel(closingDate),
    dueLabel: longLabel(dueDate),
    isConfigured: !!(configured.closingDate && configured.dueDate),
  };
}

// Días entre hoy y una fecha (negativo si ya pasó) con etiqueta corta:
// "12d", "hoy", "hace 3d". Se usa para las fechas de cierre/vencimiento.
export function getDaysUntilDate(date, today = new Date()) {
  const target = date instanceof Date ? date : parseDate(date);
  if (!target) return { days: null, label: null };
  const base = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
  const days = Math.round(
    (new Date(target.getFullYear(), target.getMonth(), target.getDate()).getTime() - base) /
      86400000
  );
  const label = days > 0 ? `${days}d` : days === 0 ? 'hoy' : `hace ${Math.abs(days)}d`;
  return { days, label };
}

// Devuelve { prevClosingDate, currentClosingDate } como Date para una tarjeta y mes.
// Ambos salen de `getCardMonthDates`, así el período facturado y las etiquetas
// nunca pueden discrepar.
export function getCardClosingDates(card, year, month) {
  const { year: prevYear, month: prevMonth } = getPreviousMonth(year, month);
  return {
    prevClosingDate: getCardMonthDates(card, prevYear, prevMonth).closingDate,
    currentClosingDate: getCardMonthDates(card, year, month).closingDate,
  };
}

// Fecha de cierre (Date) del período que cierra en `month`, con el mismo criterio que el
// filtrado de transacciones: fecha configurada → `defaultClosingDay` → último día del mes.
// Es la fuente de verdad para decidir si el período ya cerró (ej. card fantasma de resumen).
export function getPeriodClosingDate(card, year, month) {
  return getCardClosingDates(card, year, month).currentClosingDate;
}

// Filtra y ordena las transacciones de una tarjeta por período de facturación.
// El período es (prevClosingDate, currentClosingDate] — exclusivo en el cierre anterior,
// inclusivo en el cierre actual. Devuelve array ordenado más reciente primero.
export function filterAndSortBillingPeriodTransactions(
  transactionsObj,
  prevClosingDate,
  currentClosingDate
) {
  const truncate = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const prevTime = truncate(prevClosingDate);
  const currentTime = truncate(currentClosingDate);

  const filtered = [];
  Object.keys(transactionsObj || {}).forEach((key) => {
    const t = transactionsObj[key];
    const txDate = parseDate(t.date);
    if (!txDate) return;
    const txTime = truncate(txDate);
    if (txTime > prevTime && txTime <= currentTime) {
      filtered.push({ id: key, ...t });
    }
  });

  filtered.sort((a, b) => {
    const dateA = parseDate(a.date);
    const dateB = parseDate(b.date);
    return (dateB?.getTime() || 0) - (dateA?.getTime() || 0);
  });
  return filtered;
}

// Calcula la fecha de cierre por defecto para `monthData` cuando no está configurada.
// Devuelve string YYYY-MM-DD o '' si la tarjeta no tiene día default.
export function defaultClosingDateString(card, year, month) {
  if (!card?.defaultClosingDay) return '';
  return toISODate(new Date(year, month - 1, clampDay(year, month, card.defaultClosingDay)));
}

// Calcula la fecha de vencimiento por defecto. Cae en el mes siguiente al del cierre
// cuando el día de vencimiento es <= al de cierre (caso habitual); si no, en el mismo mes.
// Mismo criterio que `getCardMonthDates` para que el badge y el período coincidan.
// Devuelve string YYYY-MM-DD o '' si la tarjeta no tiene día default.
export function defaultDueDateString(card, year, month) {
  if (!card?.defaultDueDay) return '';
  const closing = getCardMonthDates(card, year, month).closingDate;
  const dueMonth = new Date(
    closing.getFullYear(),
    closing.getMonth() + (card.defaultDueDay <= closing.getDate() ? 1 : 0),
    1
  );
  return toISODate(
    new Date(
      dueMonth.getFullYear(),
      dueMonth.getMonth(),
      clampDay(dueMonth.getFullYear(), dueMonth.getMonth() + 1, card.defaultDueDay)
    )
  );
}

// Formato de fecha amigable usado para registros en RTDB: D/M/YYYY (sin padding).
function formatDayMonthYear(date) {
  const d = date instanceof Date ? date : parseDate(date);
  if (!d) return '';
  return `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`;
}

// Construye el objeto `updates` para `bulkUpdate` que persiste el pago de tarjetas.
// Registra: pago global del mes, payments por tarjeta (solo las con saldo), una
// expense por cuota (viernes), y actualiza savings/amountARS o savings/amountUSD + history.
// Si recibe `fundWithdrawal`, mueve ese monto del fondo a ahorros ARS en el mismo update.
//
// Las keys de RTDB (`expenseKeys`, `savingsHistoryKey`) se pre-generan en el
// orquestador con `generateKey` y se pasan acá, manteniendo el helper puro.
export function buildPaymentUpdates({
  cards,
  cardTotals, // Map<cardId, amount>
  paymentMonthKey,
  selectedMonth,
  selectedYear,
  monthName, // para el campo `description`
  roundedAmount,
  numberOfPayments,
  paymentDates,
  paymentAmounts,
  totalPaid,
  dollarRateVenta,
  currentSavings,
  expenseKeys, // Array<string> con length = numberOfPayments
  savingsHistoryKey,
  source, // 'ars' | 'usd'
  totalInstallments, // cantidad total de cuotas del pago (default: numberOfPayments)
  allPaymentAmounts, // montos de todas las cuotas (default: paymentAmounts)
  installmentDates, // fechas de todas las cuotas (default: paymentDates)
  pendingPaymentGroup, // agrupa las cuotas pendientes de este pago
  cardId, // tarjeta única (si el pago fue de una sola)
  cardName,
  cardIds,
  fundWithdrawal, // retiro de un fondo para cubrir el pago (solo ARS)
}) {
  const firstFormatted = formatDayMonthYear(paymentDates[0]);
  const nowIso = new Date().toISOString();
  const updates = {};

  const installmentsCount = totalInstallments ?? numberOfPayments;
  const amounts = allPaymentAmounts || paymentAmounts;
  const dates = installmentDates || paymentDates;
  // El total del pago es siempre la suma de las cuotas. No se estima.
  const paidTotal = amounts.reduce((sum, a) => sum + (Number(a) || 0), 0) || totalPaid || roundedAmount;

  updates[`creditCardPayments/${paymentMonthKey}`] = {
    amount: paidTotal,
    totalPaid: paidTotal,
    firstPaymentAmount: roundedAmount,
    installmentCount: installmentsCount,
    date: firstFormatted,
    dateISO: toISODate(firstFormatted),
    description: `Pago total de tarjetas - ${monthName} ${selectedYear}`,
    paymentDate: nowIso,
    numberOfPayments: installmentsCount,
    paymentAmounts: amounts,
    installmentDates: dates.map(formatDayMonthYear),
    cardDetails: cards.map((c) => ({ id: c.id, name: c.name, amount: cardTotals[c.id] || 0 })),
  };

  cards.forEach((card) => {
    const cardAmount = cardTotals[card.id] || 0;
    if (cardAmount > 0) {
      updates[`creditCards/${card.id}/payments/${paymentMonthKey}`] = {
        amount: cardAmount,
        date: firstFormatted,
        dateISO: toISODate(firstFormatted),
        paymentDate: nowIso,
        numberOfPayments: installmentsCount,
        paymentAmounts: amounts,
        installmentDates: dates.map(formatDayMonthYear),
      };
    }
  });

  const isUSD = source === 'usd';

  // Se registran todas las cuotas del pago en una sola operación. La primera
  // impacta ahorros en el wizard; las siguientes quedan ocultas y excluidas de
  // los totales hasta que llegue su fecha, momento en que se muestran con el
  // botón "Pagar". Al pagarlas recién ahí impactan ahorros y entran al total.
  for (let i = 0; i < installmentsCount; i++) {
    const rawAmount = amounts[i] ?? 0;
    const isPending = i > 0;
    // El fondo puede cubrir todo el pago y dejar cuotas pendientes en cero.
    if (isPending && rawAmount <= 0) continue;
    updates[`expenses/${expenseKeys[i]}`] = {
      amount: isUSD ? rawAmount * dollarRateVenta : rawAmount,
      amountUSD: isUSD ? rawAmount : rawAmount / dollarRateVenta,
      category: 'Tarjetas de credito',
      subcategory: '',
      date: formatDayMonthYear(dates[i] || paymentDates[0]),
      dateISO: toISODate(dates[i] || paymentDates[0]),
      description: isPending
        ? `Pago tarjeta - Cuota ${i + 1}/${installmentsCount}`
        : `Pago ${i + 1}/${installmentsCount} tarjetas - ${monthName} ${selectedYear}`,
      valorUSD: dollarRateVenta,
      paymentMethod: 'cash',
      creditCardPayment: true,
      paymentMonth: paymentMonthKey,
      ...(isPending
        ? {
            pendingImpact: true,
            hiddenFromList: true,
            excludeFromTotal: true,
            cardPaymentGroup: pendingPaymentGroup,
            cardId: cardId || null,
            cardName: cardName || null,
            cardIds: cardIds || [],
          }
        : {}),
    };
  }

  const savingsPath = isUSD ? 'savings/amountUSD' : 'savings/amountARS';
  const historyPath = isUSD ? 'savings/amountUSDHistory' : 'savings/amountARSHistory';

  // El retiro del fondo es siempre en ARS y ocurre antes del pago: primero
  // entra a ahorros y después se descuenta la primera cuota. Solo se soporta
  // en pagos desde ahorros en ARS (el wizard de tarjetas usa esa moneda).
  const withdrawal = !isUSD && fundWithdrawal && fundWithdrawal.amount > 0
    ? fundWithdrawal
    : null;
  const withdrawalAmount = withdrawal?.amount || 0;
  const savingsBeforePayment = (Number(currentSavings) || 0) + withdrawalAmount;

  const newSavingsTotal = savingsBeforePayment - roundedAmount;
  updates[savingsPath] = newSavingsTotal;
  updates[`${historyPath}/${savingsHistoryKey}`] = {
    date: firstFormatted,
    amount: -roundedAmount,
    newTotal: newSavingsTotal,
    description: `Pago de tarjetas - ${monthName} ${selectedYear}`,
    source: 'creditCardPayment',
  };

  if (withdrawal) {
    const newFundBalance = (Number(withdrawal.currentFundBalance) || 0) - withdrawal.amount;
    updates[`savingsFunds/${withdrawal.fundId}/balance`] = newFundBalance;
    updates[`savingsFunds/${withdrawal.fundId}/lastContribution`] = nowIso;
    updates[`savingsFunds/${withdrawal.fundId}/history/${withdrawal.fundHistoryKey}`] = {
      type: 'withdrawal',
      amount: withdrawal.amount,
      description: withdrawal.description
        || `Retiro para pago de tarjetas - ${monthName} ${selectedYear}`,
      date: firstFormatted,
      timestamp: Date.now(),
      newTotal: newFundBalance,
      cardPayment: true,
    };
    updates[`savings/amountARSHistory/${withdrawal.savingsHistoryKey}`] = {
      date: firstFormatted,
      amount: withdrawal.amount,
      newTotal: savingsBeforePayment,
      description: `Retiro de ${withdrawal.fundName || 'fondo'} para pago de tarjetas`,
    };
  }

  return updates;
}
