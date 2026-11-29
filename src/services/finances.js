import * as db from './database';
import { getDate } from '../utils';
import {
  buildCashTransactionUpdates,
  buildCardPurchaseUpdates,
  buildSavingsUpdates,
} from '../domain/finances/mutations';
import { withDateISO } from '../domain/finances/dateISO';

// === Gastos ===

export const addExpense = (data) => db.push('expenses', withDateISO(data));

export const updateExpense = (id, data) => db.update(`expenses/${id}`, withDateISO(data));

export const removeExpense = (id) => db.remove(`expenses/${id}`);

// Gasto/ingreso en efectivo: movimiento + saldo + historial en una sola
// operación atómica. `delta` va con signo (negativo para gasto).
export const addCashTransaction = async ({
  type,
  transaction,
  currency,
  delta,
  currentBalance,
  historyDescription,
}) => {
  const collection = type === 'expense' ? 'expenses' : 'incomes';
  const transactionKey = db.generateKey(collection);
  const historyPath = currency === 'USD'
    ? 'savings/amountUSDHistory'
    : 'savings/amountARSHistory';
  const historyKey = db.generateKey(historyPath);

  await db.bulkUpdate(buildCashTransactionUpdates({
    type,
    transactionKey,
    transaction: withDateISO(transaction),
    currency,
    delta,
    currentBalance,
    historyKey,
    date: getDate(),
    historyExtras: {
      description: historyDescription || transaction.description || '',
    },
  }));

  return transactionKey;
};

// Compra con tarjeta en N cuotas: todas las cuotas de la tarjeta y sus gastos
// espejo se guardan en un único update atómico (2N paths, 1 round-trip).
export const addCardPurchase = async ({ cardId, transactions }) => {
  const entries = transactions.map((transaction) => ({
    cardKey: db.generateKey(`creditCards/transactions/${cardId}`),
    expenseKey: db.generateKey('expenses'),
    transaction: withDateISO(transaction),
  }));

  await db.bulkUpdate(buildCardPurchaseUpdates({ cardId, entries }));
};

// Elimina la tarjeta y su historial de compras en una sola operación. Los
// gastos/pagos históricos de finanzas se conservan.
export const removeCardWithTransactions = (cardId) =>
  db.bulkUpdate({
    [`creditCards/${cardId}`]: null,
    [`creditCards/transactions/${cardId}`]: null,
  });

// Impacta en ahorros una cuota de tarjeta creada como pendiente.
// Al finalizar el wizard ya quedaron registrados el pago, las cuotas, el gasto
// y el estado pagado de la tarjeta. Lo único que se difiere es el descuento de
// ahorros: al "pagar" la cuota se descuenta el monto y nada más.
export const impactPendingExpense = async ({ tx, currentBalance }) => {
  if (!tx?._key) throw new Error('Movimiento inválido');
  const currency = tx.currency === 'USD' ? 'USD' : 'ARS';
  const amount = currency === 'USD'
    ? (tx.amountUSD ?? tx.amount ?? 0)
    : (tx.amount ?? 0);
  if (!amount) throw new Error('Monto inválido');

  const historyPath = currency === 'USD'
    ? 'savings/amountUSDHistory'
    : 'savings/amountARSHistory';
  const historyKey = db.generateKey(historyPath);
  const absoluteAmount = Math.abs(amount);

  await db.bulkUpdate({
    ...buildSavingsUpdates({
      currency,
      delta: -absoluteAmount,
      currentBalance,
      historyKey,
      date: getDate(),
      historyExtras: {
        description: tx.description || 'Pago de cuota',
        source: 'pendingCardInstallment',
      },
    }),
    [`expenses/${tx._key}/pendingImpact`]: null,
    [`expenses/${tx._key}/hiddenFromList`]: false,
    [`expenses/${tx._key}/excludeFromTotal`]: false,
    [`expenses/${tx._key}/creditCardPayment`]: true,
  });
};

// === Ingresos ===

export const addIncome = (data) => db.push('incomes', withDateISO(data));

export const updateIncome = (id, data) => db.update(`incomes/${id}`, withDateISO(data));

export const removeIncome = (id) => db.remove(`incomes/${id}`);

// === Tarjetas de crédito ===

export const addCreditCard = (data) => db.push('creditCards', data);

export const updateCreditCard = (cardId, data) =>
  db.update(`creditCards/${cardId}`, data);

export const setCardDatesForMonth = (cardId, monthKey, dates) =>
  db.update(`creditCards/${cardId}/dates/${monthKey}`, dates);

export const setCardStatement = (cardId, yearMonth, data) =>
  db.write(`creditCards/${cardId}/statements/${yearMonth}`, data);

export const addCardTransaction = (cardId, data) =>
  db.push(`creditCards/transactions/${cardId}`, withDateISO(data));
