import {
  applyFundToInstallments,
  buildInstallmentAmounts,
  buildPaymentUpdates,
  getPaymentTotal,
} from './creditCardsHelpers';

const baseArgs = {
  cards: [{ id: 'card-1', name: 'Visa' }],
  cardTotals: { 'card-1': 700000 },
  paymentMonthKey: '2026-09',
  selectedMonth: 9,
  selectedYear: 2026,
  monthName: 'Septiembre',
  roundedAmount: 550000,
  numberOfPayments: 2,
  paymentDates: ['22/10/2026', '23/10/2026'],
  paymentAmounts: [550000, 150000],
  totalPaid: 700000,
  dollarRateVenta: 1000,
  currentSavings: 1000000,
  expenseKeys: ['expense-1', 'expense-2'],
  savingsHistoryKey: 'history-1',
  source: 'ars',
  totalInstallments: 2,
  allPaymentAmounts: [550000, 150000],
  installmentDates: ['22/10/2026', '23/10/2026'],
  pendingPaymentGroup: 'group-1',
  cardId: 'card-1',
  cardName: 'Visa',
  cardIds: ['card-1'],
};

describe('buildInstallmentAmounts', () => {
  it('divide un pago exacto en cuotas iguales', () => {
    expect(buildInstallmentAmounts(375000, 2)).toEqual(['187500', '187500']);
  });

  it('reparte los centavos sobrantes sin perder plata', () => {
    expect(buildInstallmentAmounts(100, 3)).toEqual(['33,34', '33,33', '33,33']);
  });
});

describe('applyFundToInstallments', () => {
  it('si el fondo no supera la cuota 1, no cambia las cuotas', () => {
    expect(applyFundToInstallments([187500, 187500], 375000, 100000))
      .toEqual([187500, 187500]);
  });

  it('si el fondo supera la cuota 1, la cuota 1 pasa a ser el fondo', () => {
    expect(applyFundToInstallments([187500, 187500], 375000, 300000))
      .toEqual([300000, 75000]);
  });

  it('reparte el resto entre todas las cuotas que faltan', () => {
    expect(applyFundToInstallments([100000, 100000, 100000], 300000, 150000))
      .toEqual([150000, 75000, 75000]);
  });

  it('si el fondo cubre todo, las cuotas restantes quedan en cero', () => {
    expect(applyFundToInstallments([100000, 100000], 200000, 200000))
      .toEqual([200000, 0]);
  });

  it('con un solo pago no cambia el monto de la cuota', () => {
    expect(applyFundToInstallments([750000], 750000, 300000)).toEqual([750000]);
  });
});

describe('buildPaymentUpdates', () => {
  it('guarda todas las cuotas del pago y solo impacta la primera en ahorros', () => {
    const updates = buildPaymentUpdates(baseArgs);
    const record = updates['creditCardPayments/2026-09'];

    expect(record.paymentAmounts).toEqual([550000, 150000]);
    expect(record.installmentDates).toEqual(['22/10/2026', '23/10/2026']);
    expect(record.totalPaid).toBe(700000);
    expect(record.amount).toBe(700000);
    expect(record.firstPaymentAmount).toBe(550000);

    expect(updates['savings/amountARS']).toBe(450000);
    expect(updates['savings/amountARSHistory/history-1'].amount).toBe(-550000);

    expect(updates['expenses/expense-1'].pendingImpact).toBeUndefined();
    expect(updates['expenses/expense-1'].date).toBe('22/10/2026');

    expect(updates['expenses/expense-2'].pendingImpact).toBe(true);
    expect(updates['expenses/expense-2'].cardPaymentGroup).toBe('group-1');
    expect(updates['expenses/expense-2'].cardId).toBe('card-1');
    expect(updates['expenses/expense-2'].hiddenFromList).toBe(true);
    expect(updates['expenses/expense-2'].excludeFromTotal).toBe(true);
  });

  it('marca la tarjeta como pagada desde el wizard', () => {
    const updates = buildPaymentUpdates(baseArgs);
    const cardPayment = updates['creditCards/card-1/payments/2026-09'];

    expect(cardPayment.amount).toBe(700000);
    expect(cardPayment.paymentAmounts).toEqual([550000, 150000]);
  });

  it('retira de un fondo y lo suma a ahorros antes de descontar el pago', () => {
    const updates = buildPaymentUpdates({
      ...baseArgs,
      fundWithdrawal: {
        fundId: 'fund-1',
        fundName: 'Viaje',
        amount: 300000,
        currentFundBalance: 500000,
        fundHistoryKey: 'fund-history-1',
        savingsHistoryKey: 'fund-savings-history-1',
      },
    });

    // 1.000.000 en ahorros + 300.000 del fondo - 550.000 de la primera cuota.
    expect(updates['savings/amountARS']).toBe(750000);
    expect(updates['savings/amountARSHistory/history-1'].newTotal).toBe(750000);
    expect(updates['savings/amountARSHistory/fund-savings-history-1']).toMatchObject({
      date: '22/10/2026',
      amount: 300000,
      newTotal: 1300000,
    });

    expect(updates['savingsFunds/fund-1/balance']).toBe(200000);
    expect(updates['savingsFunds/fund-1/history/fund-history-1']).toMatchObject({
      type: 'withdrawal',
      amount: 300000,
      date: '22/10/2026',
      newTotal: 200000,
      cardPayment: true,
    });
  });
});

describe('getPaymentTotal', () => {
  it('usa la suma de paymentAmounts si el registro viejo no tiene totalPaid', () => {
    const oldRecord = {
      amount: 550000,
      numberOfPayments: 1,
      paymentAmounts: [550000],
      cardDetails: [
        { id: 'card-1', name: 'Visa', amount: 200000 },
        { id: 'card-2', name: 'Master', amount: 145100 },
      ],
    };

    expect(getPaymentTotal(oldRecord)).toBe(550000);
  });

  it('prioriza totalPaid cuando existe', () => {
    expect(getPaymentTotal({ totalPaid: 700000, paymentAmounts: [550000, 150000] })).toBe(700000);
  });

  it('cae en amount si no hay totalPaid ni paymentAmounts', () => {
    expect(getPaymentTotal({ amount: 345100 })).toBe(345100);
  });
});
