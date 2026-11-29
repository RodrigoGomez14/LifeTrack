import { buildDateISOUpdates, withDateISO } from './dateISO';

describe('withDateISO', () => {
  it('agrega dateISO a un registro nuevo', () => {
    expect(withDateISO({ date: '27/10/2026', amount: 100 })).toEqual({
      date: '27/10/2026',
      dateISO: '2026-10-27',
      amount: 100,
    });
  });

  it('no pisa un dateISO existente ni datos sin fecha', () => {
    const existing = { date: '27/10/2026', dateISO: '2026-10-27' };
    expect(withDateISO(existing)).toBe(existing);
    const noDate = { amount: 100 };
    expect(withDateISO(noDate)).toBe(noDate);
  });
});

describe('buildDateISOUpdates', () => {
  it('genera paths para gastos, ingresos y exchanges', () => {
    const { updates, counts } = buildDateISOUpdates({
      expenses: {
        e1: { date: '27/10/2026' },
        e2: { date: '2026-10-28' },
        e3: { date: '27/10/2026', dateISO: '2026-10-27' },
      },
      incomes: {
        i1: { date: '01/09/2026' },
      },
      exchanges: {
        x1: { date: '31/12/2025' },
      },
    });

    expect(updates['expenses/e1/dateISO']).toBe('2026-10-27');
    expect(updates['expenses/e2/dateISO']).toBe('2026-10-28');
    expect(updates['expenses/e3/dateISO']).toBeUndefined();
    expect(updates['incomes/i1/dateISO']).toBe('2026-09-01');
    expect(updates['exchanges/x1/dateISO']).toBe('2025-12-31');
    expect(counts).toEqual({
      expenses: 2,
      incomes: 1,
      exchanges: 1,
      cardTransactions: 0,
      creditCardPayments: 0,
    });
  });

  it('recorre transacciones de tarjeta anidadas por tarjeta', () => {
    const { updates, counts } = buildDateISOUpdates({
      cardTransactions: {
        visa: {
          t1: { date: '5/3/2026' },
          t2: { date: '6/3/2026', dateISO: '2026-03-06' },
        },
        amex: {
          t3: { date: '7/3/2026' },
        },
      },
    });

    expect(updates['creditCards/transactions/visa/t1/dateISO']).toBe('2026-03-05');
    expect(updates['creditCards/transactions/visa/t2/dateISO']).toBeUndefined();
    expect(updates['creditCards/transactions/amex/t3/dateISO']).toBe('2026-03-07');
    expect(counts.cardTransactions).toBe(2);
  });

  it('migra pagos de tarjeta por mes', () => {
    const { updates } = buildDateISOUpdates({
      creditCardPayments: {
        '2026-10': { date: '10/10/2026' },
        '2026-09': { date: '10/9/2026', dateISO: '2026-09-10' },
      },
    });

    expect(updates['creditCardPayments/2026-10/dateISO']).toBe('2026-10-10');
    expect(updates['creditCardPayments/2026-09/dateISO']).toBeUndefined();
  });

  it('ignora fechas inválidas y nodos nulos', () => {
    const { updates, counts } = buildDateISOUpdates({
      expenses: { bad: { date: 'no-es-fecha' } },
      incomes: null,
    });

    expect(updates).toEqual({});
    expect(counts.expenses).toBe(0);
  });
});
