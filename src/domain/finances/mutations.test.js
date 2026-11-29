import {
  buildCashTransactionUpdates,
  buildCardPurchaseUpdates,
  buildExchangeUpdates,
  buildSavingsUpdates,
} from './mutations';

describe('buildSavingsUpdates', () => {
  it('actualiza saldo ARS e historial en el mismo objeto', () => {
    const updates = buildSavingsUpdates({
      currency: 'ARS',
      delta: -1500,
      currentBalance: 10000,
      historyKey: 'hist-1',
      date: '27/10/2026',
      historyExtras: { description: 'Super' },
    });

    expect(updates['savings/amountARS']).toBe(8500);
    expect(updates['savings/amountARSHistory/hist-1']).toEqual({
      date: '27/10/2026',
      amount: -1500,
      newTotal: 8500,
      description: 'Super',
    });
  });

  it('usa amountUSD y el historial USD', () => {
    const updates = buildSavingsUpdates({
      currency: 'USD',
      delta: 25,
      currentBalance: 100,
      historyKey: 'hist-usd',
      date: '27/10/2026',
    });

    expect(updates['savings/amountUSD']).toBe(125);
    expect(updates['savings/amountUSDHistory/hist-usd']).toEqual({
      date: '27/10/2026',
      amountUSD: 25,
      newTotal: 125,
    });
  });

  it('trata saldo nulo como 0', () => {
    const updates = buildSavingsUpdates({
      currency: 'ARS',
      delta: -100,
      currentBalance: null,
      historyKey: 'h',
      date: '27/10/2026',
    });
    expect(updates['savings/amountARS']).toBe(-100);
  });

  it('falla con una moneda desconocida', () => {
    expect(() => buildSavingsUpdates({ currency: 'EUR' })).toThrow('Moneda desconocida');
  });
});

describe('buildCashTransactionUpdates', () => {
  it('guarda un gasto y su impacto en ahorros', () => {
    const updates = buildCashTransactionUpdates({
      type: 'expense',
      transactionKey: 'tx-1',
      transaction: { amount: 1500, category: 'Supermercado' },
      currency: 'ARS',
      delta: -1500,
      currentBalance: 10000,
      historyKey: 'h-1',
      date: '27/10/2026',
    });

    expect(updates['expenses/tx-1']).toEqual({ amount: 1500, category: 'Supermercado' });
    expect(updates['savings/amountARS']).toBe(8500);
    expect(updates['savings/amountARSHistory/h-1']).toBeTruthy();
  });

  it('guarda un ingreso y su impacto en ahorros', () => {
    const updates = buildCashTransactionUpdates({
      type: 'income',
      transactionKey: 'tx-2',
      transaction: { amount: 5000, category: 'Sueldo' },
      currency: 'ARS',
      delta: 5000,
      currentBalance: 1000,
      historyKey: 'h-2',
      date: '27/10/2026',
    });

    expect(updates['incomes/tx-2']).toBeTruthy();
    expect(updates['savings/amountARS']).toBe(6000);
  });
});

describe('buildCardPurchaseUpdates', () => {
  it('guarda tarjeta y gasto espejo por cada cuota', () => {
    const updates = buildCardPurchaseUpdates({
      cardId: 'visa',
      entries: [
        { cardKey: 'c1', expenseKey: 'e1', transaction: { amount: 1000, currentInstallment: 1 } },
        { cardKey: 'c2', expenseKey: 'e2', transaction: { amount: 1000, currentInstallment: 2 } },
      ],
    });

    expect(Object.keys(updates)).toHaveLength(4);
    expect(updates['creditCards/transactions/visa/c1']).toEqual({ amount: 1000, currentInstallment: 1 });
    expect(updates['expenses/e1']).toMatchObject({
      amount: 1000,
      creditCardTransaction: true,
      excludeFromTotal: true,
      hiddenFromList: false,
    });
  });
});

describe('buildExchangeUpdates', () => {
  it('mueve ARS y USD en una compra', () => {
    const updates = buildExchangeUpdates({
      exchangeKey: 'ex-1',
      exchange: { operationType: 'Compra', amountARS: 100000, amountUSD: 100 },
      arsDelta: -100000,
      usdDelta: 100,
      currentARS: 500000,
      currentUSD: 50,
      arsHistoryKey: 'ha',
      usdHistoryKey: 'hu',
      date: '27/10/2026',
    });

    expect(updates['exchanges/ex-1']).toBeTruthy();
    expect(updates['savings/amountARS']).toBe(400000);
    expect(updates['savings/amountUSD']).toBe(150);
    expect(updates['savings/amountARSHistory/ha'].amount).toBe(-100000);
    expect(updates['savings/amountUSDHistory/hu'].amountUSD).toBe(100);
  });

  it('mueve ARS y USD en una venta', () => {
    const updates = buildExchangeUpdates({
      exchangeKey: 'ex-2',
      exchange: { operationType: 'Venta', amountARS: 50000, amountUSD: 50 },
      arsDelta: 50000,
      usdDelta: -50,
      currentARS: 100000,
      currentUSD: 80,
      arsHistoryKey: 'ha2',
      usdHistoryKey: 'hu2',
      date: '27/10/2026',
    });

    expect(updates['savings/amountARS']).toBe(150000);
    expect(updates['savings/amountUSD']).toBe(30);
  });
});
