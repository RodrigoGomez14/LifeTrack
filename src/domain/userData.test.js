import {
  buildCreditCards,
  buildExchanges,
  buildFinances,
  buildPlants,
  buildUserData,
  emptyUserData,
} from './userData';

describe('buildFinances', () => {
  it('agrupa por año/mes y agrega _key sin mutar la entrada', () => {
    const incomes = {
      i1: { amount: 1000, date: '05/10/2026' },
    };
    const expenses = {
      e1: { amount: 300, date: '27/10/2026', category: 'Super' },
    };

    const result = buildFinances(expenses, incomes);

    expect(result.incomes[2026].months[10].data[0]._key).toBe('i1');
    expect(result.expenses[2026].months[10].data[0]._key).toBe('e1');
    expect(incomes.i1._key).toBeUndefined();
    expect(result.incomes[2026].total).toBe(1000);
    expect(result.expenses[2026].total).toBe(300);
  });

  it('incluye USD convertido en totales', () => {
    const result = buildFinances({
      e1: { amount: 0, amountUSD: 10, valorUSD: 1000, date: '27/10/2026' },
    }, {});

    expect(result.expenses[2026].months[10].total).toBe(10000);
    expect(result.expenses[2026].months[10].totalUSD).toBe(10);
  });

  it('respeta excludeFromTotal en gastos', () => {
    const result = buildFinances({
      e1: { amount: 500, excludeFromTotal: true, date: '27/10/2026' },
      e2: { amount: 200, date: '27/10/2026' },
    }, {});

    expect(result.expenses[2026].total).toBe(200);
    expect(result.expenses[2026].months[10].data).toHaveLength(2);
  });

  it('usa dateISO cuando está presente', () => {
    const result = buildFinances({
      e1: { amount: 100, date: '01/01/2020', dateISO: '2026-10-27' },
    }, {});

    expect(result.expenses[2026].months[10].total).toBe(100);
    expect(result.expenses[2020]).toBeUndefined();
  });

  it('descarta fechas inválidas sin tirar', () => {
    const result = buildFinances({
      bad: { amount: 100, date: 'no-es-fecha' },
      good: { amount: 50, date: '2026-10-27' },
    }, {});

    expect(result.expenses[2026].total).toBe(50);
    expect(Object.keys(result.expenses)).toHaveLength(1);
  });
});

describe('buildExchanges', () => {
  it('agrupa compras y ventas', () => {
    const result = buildExchanges({
      a: { operationType: 'Compra', amountARS: 1000, date: '27/10/2026' },
      b: { operationType: 'Venta', amountARS: 400, date: '27/10/2026' },
    });

    expect(result[2026].months[10].totalCompras).toBe(1000);
    expect(result[2026].months[10].totalVentas).toBe(400);
    expect(result[2026].months[10].data[0]._key).toBe('a');
  });
});

describe('buildPlants', () => {
  it('normaliza el shape y no rompe si falta el nodo', () => {
    expect(buildPlants(null)).toEqual({
      active: {},
      history: {},
      aditives: {},
      ambientes: {},
      plan: {},
    });
  });
});

describe('buildCreditCards', () => {
  it('agrega date legacy sin mutar el snapshot original', () => {
    const raw = {
      visa: {
        name: 'Visa',
        payments: { '2026-10': { amount: 100 } },
      },
      transactions: { visa: {} },
    };

    const result = buildCreditCards(raw);

    expect(result.visa.payments['2026-10'].date).toBe('1/1/2023');
    expect(raw.visa.payments['2026-10'].date).toBeUndefined();
    expect(result.transactions).toBe(raw.transactions);
  });
});

describe('buildUserData', () => {
  it('arma el shape completo con defaults', () => {
    const result = buildUserData({ config: { birthday: '01/01' } });

    expect(result.finances).toEqual({ incomes: {}, expenses: {} });
    expect(result.plants.active).toEqual({});
    expect(result.config.birthday).toBe('01/01');
    expect(emptyUserData().creditCards).toEqual({});
  });
});
