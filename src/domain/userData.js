import { parseDate } from '../utils';
import { getTransactionArs, getTransactionUsd } from './finances/aggregate';

// Modelo de datos que consume la app. Las funciones son puras y se usan tanto
// en las suscripciones por dominio como en los tests.

const makeYear = () => ({
  total: 0,
  totalUSD: 0,
  months: Object.fromEntries(
    Array.from({ length: 12 }, (_, index) => [
      index + 1,
      { total: 0, totalUSD: 0, data: [] },
    ])
  ),
});

export const emptyUserData = () => ({
  finances: { incomes: {}, expenses: {} },
  savings: {},
  plants: {
    active: {},
    history: {},
    aditives: {},
    ambientes: {},
    plan: {},
  },
  habits: {},
  creditCards: {},
  exchanges: {},
  savingsFunds: {},
  creditCardPayments: {},
  config: {},
});

const getYearMonth = (value) => {
  const parsed = parseDate(value);
  if (!parsed) return null;
  return { year: parsed.getFullYear(), month: parsed.getMonth() + 1 };
};

const addTransactionToGroup = (group, type, transactionId, transaction) => {
  if (!transaction?.date) return;

  const dateParts = getYearMonth(transaction.dateISO || transaction.date);
  if (!dateParts) return;

  const { month, year } = dateParts;
  if (!group[year]) group[year] = makeYear();

  const yearNode = group[year];
  const monthNode = yearNode.months[month];
  const normalized = { ...transaction, _key: transactionId };
  monthNode.data.push(normalized);

  if (type === 'expenses' && transaction.excludeFromTotal) return;

  const effectiveAmount = getTransactionArs(transaction, transaction.valorUSD || 1);
  const effectiveAmountUSD = getTransactionUsd(transaction, transaction.valorUSD || 1);

  monthNode.total += effectiveAmount;
  monthNode.totalUSD += effectiveAmountUSD;
  yearNode.total += effectiveAmount;
  yearNode.totalUSD += effectiveAmountUSD;
};

export const buildFinances = (expenses, incomes) => {
  const finances = { incomes: {}, expenses: {} };

  Object.entries(incomes || {}).forEach(([id, transaction]) => {
    addTransactionToGroup(finances.incomes, 'incomes', id, transaction);
  });

  Object.entries(expenses || {}).forEach(([id, transaction]) => {
    addTransactionToGroup(finances.expenses, 'expenses', id, transaction);
  });

  return finances;
};

export const buildExchanges = (exchanges) => {
  const grouped = {};

  Object.entries(exchanges || {}).forEach(([id, exchange]) => {
    if (!exchange?.date && !exchange?.dateISO) return;

    const dateParts = getYearMonth(exchange.dateISO || exchange.date);
    if (!dateParts) return;

    const { month, year } = dateParts;
    if (!grouped[year]) grouped[year] = { months: {} };
    if (!grouped[year].months[month]) {
      grouped[year].months[month] = { data: [], totalCompras: 0, totalVentas: 0 };
    }

    const monthNode = grouped[year].months[month];
    monthNode.data.push({ ...exchange, _key: id });
    if (exchange.operationType === 'Compra') {
      monthNode.totalCompras += exchange.amountARS || 0;
    } else {
      monthNode.totalVentas += exchange.amountARS || 0;
    }
  });

  return grouped;
};

export const buildPlants = (plants) => ({
  active: plants?.active || {},
  history: plants?.history || {},
  aditives: plants?.aditives || {},
  ambientes: plants?.ambientes || {},
  plan: plants?.plan || {},
});

export const buildCreditCards = (creditCards) => {
  if (!creditCards) return {};

  const cards = { ...creditCards };
  Object.entries(cards).forEach(([cardId, card]) => {
    if (cardId === 'transactions' || !card?.payments) return;

    const payments = { ...card.payments };
    Object.entries(payments).forEach(([monthKey, payment]) => {
      if (payment && typeof payment === 'object' && !payment.date) {
        payments[monthKey] = { ...payment, date: '1/1/2023' };
      }
    });
    cards[cardId] = { ...card, payments };
  });

  return cards;
};

// Útil para tests y para cualquier consumidor que reciba un snapshot completo.
export const buildUserData = (data = {}) => ({
  finances: buildFinances(data.expenses, data.incomes),
  savings: data.savings || {},
  plants: buildPlants(data.plants),
  habits: data.habits || {},
  creditCards: buildCreditCards(data.creditCards),
  exchanges: buildExchanges(data.exchanges),
  savingsFunds: data.savingsFunds || {},
  creditCardPayments: data.creditCardPayments || {},
  config: data.config || {},
});
