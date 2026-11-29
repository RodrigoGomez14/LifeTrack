// Constructores puros de updates multi-path para RTDB.
// No conocen Firebase: reciben las keys ya generadas y devuelven el objeto
// que después se pasa a `bulkUpdate`. Así se pueden testear sin emulador.

const SAVINGS_PATHS = {
  ARS: {
    balance: 'savings/amountARS',
    history: 'savings/amountARSHistory',
    amountField: 'amount',
  },
  USD: {
    balance: 'savings/amountUSD',
    history: 'savings/amountUSDHistory',
    amountField: 'amountUSD',
  },
};

export const buildSavingsUpdates = ({
  currency,
  delta,
  currentBalance,
  historyKey,
  date,
  historyExtras = {},
}) => {
  const paths = SAVINGS_PATHS[currency];
  if (!paths) throw new Error(`Moneda desconocida: ${currency}`);

  const newTotal = (Number(currentBalance) || 0) + (Number(delta) || 0);

  return {
    [paths.balance]: newTotal,
    [`${paths.history}/${historyKey}`]: {
      date,
      [paths.amountField]: delta,
      newTotal,
      ...historyExtras,
    },
  };
};

// Gasto/ingreso en efectivo: registra el movimiento y mueve el saldo en una
// sola operación atómica.
export const buildCashTransactionUpdates = ({
  type,
  transactionKey,
  transaction,
  currency,
  delta,
  currentBalance,
  historyKey,
  date,
  historyExtras,
}) => {
  const collection = type === 'expense' ? 'expenses' : type === 'income' ? 'incomes' : null;
  if (!collection) throw new Error(`Tipo de movimiento desconocido: ${type}`);

  return {
    [`${collection}/${transactionKey}`]: transaction,
    ...buildSavingsUpdates({
      currency,
      delta,
      currentBalance,
      historyKey,
      date,
      historyExtras,
    }),
  };
};

// Compra con tarjeta en N cuotas: cada cuota se guarda en el historial de la
// tarjeta y como gasto espejo, todo en el mismo update.
export const buildCardPurchaseUpdates = ({ cardId, entries }) => {
  const updates = {};

  entries.forEach(({ cardKey, expenseKey, transaction }) => {
    updates[`creditCards/transactions/${cardId}/${cardKey}`] = transaction;
    updates[`expenses/${expenseKey}`] = {
      ...transaction,
      creditCardTransaction: true,
      excludeFromTotal: true,
      hiddenFromList: false,
    };
  });

  return updates;
};

// Compra/venta de divisas: exchange + saldo ARS + saldo USD + ambos historiales.
export const buildExchangeUpdates = ({
  exchangeKey,
  exchange,
  arsDelta,
  usdDelta,
  currentARS,
  currentUSD,
  arsHistoryKey,
  usdHistoryKey,
  date,
}) => ({
  [`exchanges/${exchangeKey}`]: exchange,
  ...buildSavingsUpdates({
    currency: 'ARS',
    delta: arsDelta,
    currentBalance: currentARS,
    historyKey: arsHistoryKey,
    date,
    historyExtras: {
      operationType: exchange.operationType,
      amount_usd: exchange.amountUSD,
      description: exchange.operationType === 'Compra' ? 'Compra de dólares' : 'Venta de dólares',
      source: 'exchange',
    },
  }),
  ...buildSavingsUpdates({
    currency: 'USD',
    delta: usdDelta,
    currentBalance: currentUSD,
    historyKey: usdHistoryKey,
    date,
    historyExtras: {
      operationType: exchange.operationType,
      amount_ars: exchange.amountARS,
      description: exchange.operationType === 'Compra' ? 'Compra de dólares' : 'Venta de dólares',
      source: 'exchange',
    },
  }),
});
