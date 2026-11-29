import { toISODate } from '../../utils';

// Normaliza un registro nuevo para que siempre que tenga `date` guarde
// también `dateISO`. Si no hay fecha válida, devuelve el dato intacto.
export const withDateISO = (data) => {
  if (!data || data.dateISO || !data.date) return data;
  const dateISO = toISODate(data.date);
  return dateISO ? { ...data, dateISO } : data;
};

// Construye los updates de backfill de `dateISO` sin tocar los datos que ya
// lo tienen. Es puro para poder testear el formato de paths y los bordes.
export const buildDateISOUpdates = ({
  expenses,
  incomes,
  exchanges,
  cardTransactions,
  creditCardPayments,
} = {}) => {
  const updates = {};
  const counts = {
    expenses: 0,
    incomes: 0,
    exchanges: 0,
    cardTransactions: 0,
    creditCardPayments: 0,
  };

  const add = (path, value, counter) => {
    if (!value) return;
    updates[path] = value;
    counts[counter] += 1;
  };

  Object.entries(expenses || {}).forEach(([id, tx]) => {
    if (!tx?.date || tx.dateISO) return;
    add(`expenses/${id}/dateISO`, toISODate(tx.date), 'expenses');
  });

  Object.entries(incomes || {}).forEach(([id, tx]) => {
    if (!tx?.date || tx.dateISO) return;
    add(`incomes/${id}/dateISO`, toISODate(tx.date), 'incomes');
  });

  Object.entries(exchanges || {}).forEach(([id, tx]) => {
    if (!tx?.date || tx.dateISO) return;
    add(`exchanges/${id}/dateISO`, toISODate(tx.date), 'exchanges');
  });

  Object.entries(cardTransactions || {}).forEach(([cardId, transactions]) => {
    Object.entries(transactions || {}).forEach(([txId, tx]) => {
      if (!tx?.date || tx.dateISO) return;
      add(
        `creditCards/transactions/${cardId}/${txId}/dateISO`,
        toISODate(tx.date),
        'cardTransactions'
      );
    });
  });

  Object.entries(creditCardPayments || {}).forEach(([monthKey, payment]) => {
    if (!payment?.date || payment.dateISO) return;
    add(
      `creditCardPayments/${monthKey}/dateISO`,
      toISODate(payment.date),
      'creditCardPayments'
    );
  });

  return { updates, counts };
};
