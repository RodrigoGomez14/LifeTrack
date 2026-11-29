// Devoluciones de gastos: un gasto puede tener varias devoluciones parciales.
// `refundAmount` guarda el acumulado (fuente de verdad para los totales) y
// `refunds` conserva el detalle de cada devolución individual.

export const getRefundedAmount = (tx) => {
  const amount = Number(tx?.refundAmount);
  return Number.isFinite(amount) && amount > 0 ? amount : 0;
};

export const getRefundableRemaining = (tx) => {
  const original = Number(tx?.amount) || 0;
  return Math.max(0, original - getRefundedAmount(tx));
};

const normalizeEntry = (entry, key) => ({
  key,
  amount: Number(entry?.amount) || 0,
  date: entry?.date || '',
  dateISO: entry?.dateISO || '',
  description: entry?.description || '',
});

// Devuelve las devoluciones registradas, de la más antigua a la más nueva.
// Los gastos viejos solo tienen refundAmount/refundDescription/refundDate:
// se exponen como una única entrada para no perder ese detalle.
export const getRefundEntries = (tx) => {
  const stored = tx?.refunds && typeof tx.refunds === 'object'
    ? Object.entries(tx.refunds)
      .map(([key, entry]) => normalizeEntry(entry, key))
      .filter((entry) => entry.amount > 0)
    : [];

  if (stored.length > 0) {
    return stored.sort((a, b) => (
      (a.dateISO || '').localeCompare(b.dateISO || '') || a.key.localeCompare(b.key)
    ));
  }

  const legacyAmount = getRefundedAmount(tx);
  if (legacyAmount <= 0) return [];

  return [normalizeEntry({
    amount: legacyAmount,
    date: tx.refundDate,
    dateISO: tx.refundDateISO,
    description: tx.refundDescription,
  }, 'legacy')];
};

// Update atómico de una devolución: acumula el monto en el gasto, guarda la
// entrada individual, acredita ahorros y registra el movimiento en el historial.
export const buildRefundUpdates = ({
  expenseKey,
  amount,
  alreadyRefunded = 0,
  currentSavings = 0,
  refundKey,
  savingsHistoryKey,
  date,
  dateISO,
  description,
  previousRefund = null,
}) => {
  if (!expenseKey) throw new Error('Gasto inválido');
  const refundAmount = Number(amount) || 0;
  if (refundAmount <= 0) throw new Error('Monto de devolución inválido');

  const totalRefunded = (Number(alreadyRefunded) || 0) + refundAmount;
  const newSavings = (Number(currentSavings) || 0) + refundAmount;
  const entry = {
    amount: refundAmount,
    date: date || '',
    dateISO: dateISO || '',
    description: description || '',
  };

  const updates = {
    [`expenses/${expenseKey}/refundAmount`]: totalRefunded,
    [`expenses/${expenseKey}/refundDescription`]: entry.description,
    [`expenses/${expenseKey}/refundDate`]: entry.date,
    [`expenses/${expenseKey}/refundDateISO`]: entry.dateISO,
    [`expenses/${expenseKey}/hasRefund`]: true,
    [`expenses/${expenseKey}/refunds/${refundKey}`]: entry,
    'savings/amountARS': newSavings,
    [`savings/amountARSHistory/${savingsHistoryKey}`]: {
      date: entry.date,
      dateISO: entry.dateISO,
      amount: refundAmount,
      newTotal: newSavings,
      description: `Devolución: ${entry.description}`,
      source: 'refund',
    },
  };

  // Si la devolución anterior es previa al historial de devoluciones, se
  // migra en el mismo update para conservar su fecha y descripción.
  if (previousRefund && Number(previousRefund.amount) > 0) {
    updates[`expenses/${expenseKey}/refunds/legacy`] = {
      amount: Number(previousRefund.amount) || 0,
      date: previousRefund.date || '',
      dateISO: previousRefund.dateISO || '',
      description: previousRefund.description || '',
    };
  }

  return { updates, totalRefunded, newSavings };
};
