import {
  getLastMonths,
  getNextMonths,
  buildFlowMonths,
  buildCategoryComparison,
  buildSavingsEvolution,
  buildSavingsArsTrace,
  buildFutureCardCommitments,
  buildFundsFlow,
} from './homeChartData';

const tx = (amount, date, category = 'Auto') => ({ amount, date, category });

describe('homeChartData', () => {
  it('arma los últimos meses cruzando el cambio de año', () => {
    expect(getLastMonths(2026, 2, 3)).toEqual([
      { year: 2025, month: 12, label: 'Dic 25' },
      { year: 2026, month: 1, label: 'Ene 26' },
      { year: 2026, month: 2, label: 'Feb 26' },
    ]);
  });

  it('arma los próximos meses cruzando el cambio de año', () => {
    expect(getNextMonths(2026, 11, 3)).toEqual([
      { year: 2026, month: 11, label: 'Nov 26' },
      { year: 2026, month: 12, label: 'Dic 26' },
      { year: 2027, month: 1, label: 'Ene 27' },
    ]);
  });

  it('calcula ingresos, gastos, balance y tasa de ahorro', () => {
    const finances = {
      incomes: {
        2026: { months: { 1: { data: [tx(1000, '10/1/2026', 'Sueldo')] } } },
      },
      expenses: {
        2026: { months: { 1: { data: [tx(400, '10/1/2026')] } } },
      },
    };

    const result = buildFlowMonths({
      finances,
      currentYear: 2026,
      currentMonth: 1,
      rate: 1,
      today: new Date(2026, 0, 20),
      count: 1,
    });

    expect(result).toEqual([{
      label: 'Ene 26',
      income: 1000,
      expense: 400,
      balance: 600,
    }]);
  });

  it('compara las categorías del mes contra el promedio de los 3 meses previos', () => {
    const finances = {
      expenses: {
        2025: {
          months: {
            11: { data: [tx(400, '1/11/2025')] },
            12: { data: [tx(300, '1/12/2025')] },
          },
        },
        2026: {
          months: {
            1: { data: [tx(200, '1/1/2026')] },
            2: { data: [tx(100, '1/2/2026')] },
          },
        },
      },
      incomes: {},
    };

    const result = buildCategoryComparison({
      finances,
      currentYear: 2026,
      currentMonth: 2,
      rate: 1,
      today: new Date(2026, 1, 15),
      count: 3,
    });

    expect(result).toEqual([{ name: 'Auto', current: 100, average: 300 }]);
  });

  it('arrastra el último saldo USD y usa el saldo vivo del mes actual', () => {
    const savings = {
      amountUSDHistory: {
        c: { date: '15/12/2025', newTotal: 50 },
      },
    };

    const result = buildSavingsEvolution({
      savings,
      currentYear: 2026,
      currentMonth: 2,
      currentUSD: 80,
      count: 3,
    });

    expect(result).toEqual({
      labels: ['Dic 25', 'Ene 26', 'Feb 26'],
      usd: [50, 50, 80],
    });
  });

  it('ordena movimientos del mismo día por la cadena de saldos, no por la key', () => {
    const savings = {
      amountARSHistory: {
        // Las keys están en orden inverso al movimiento real.
        a: { date: '02/11/2026', amount: -200, newTotal: 1000, description: 'Segundo' },
        b: { date: '02/11/2026', amount: 300, newTotal: 1300, description: 'Tercero' },
        c: { date: '02/11/2026', amount: 1200, newTotal: 1200, description: 'Primero' },
      },
    };

    const result = buildSavingsArsTrace({ savings, currentARS: 1300, count: 10 });

    expect(result.entries.map((entry) => entry.description)).toEqual([
      'Saldo previo',
      'Primero',
      'Segundo',
      'Tercero',
    ]);
    expect(result.entries.map((entry) => entry.balance)).toEqual([0, 1200, 1000, 1300]);
  });

  it('arma la traza ARS con saldo previo, monto y saldo resultante', () => {
    const savings = {
      amountARSHistory: {
        b: { date: '02/11/2026', amount: -200, newTotal: 800, description: 'Súper' },
        a: { date: '01/11/2026', amount: 1000, newTotal: 1000, description: 'Sueldo' },
      },
    };

    const result = buildSavingsArsTrace({ savings, currentARS: 800, count: 10 });

    expect(result.total).toBe(2);
    expect(result.truncated).toBe(false);
    expect(result.entries.map((entry) => entry.balance)).toEqual([0, 1000, 800]);
    expect(result.entries.map((entry) => entry.amount)).toEqual([null, 1000, -200]);
    expect(result.entries[0]).toMatchObject({ label: 'Saldo previo', isOpening: true });
    expect(result.entries[1].label).toContain('Sueldo');
    expect(result.entries[2].label).toContain('Súper');
  });

  it('cierra la traza con el saldo vivo cuando el historial quedó atrás', () => {
    const savings = {
      amountARSHistory: {
        a: { date: '01/11/2026', amount: -100, newTotal: 900 },
      },
    };

    const result = buildSavingsArsTrace({ savings, currentARS: 700 });

    expect(result.total).toBe(2);
    expect(result.entries.map((entry) => entry.balance)).toEqual([1000, 900, 700]);
    expect(result.entries[2]).toMatchObject({
      amount: -200,
      isCurrent: true,
      label: 'Hoy · Saldo actual',
    });
  });

  it('limita la ventana y calcula el saldo previo al primer movimiento visible', () => {
    const savings = {
      amountARSHistory: {
        a: { date: '01/11/2026', amount: 1000, newTotal: 1000 },
        b: { date: '02/11/2026', amount: -100, newTotal: 900 },
        c: { date: '03/11/2026', amount: -200, newTotal: 700 },
      },
    };

    const result = buildSavingsArsTrace({ savings, currentARS: 700, count: 2 });

    expect(result.total).toBe(3);
    expect(result.truncated).toBe(true);
    expect(result.entries.map((entry) => entry.balance)).toEqual([1000, 900, 700]);
  });

  it('filtra la traza a los últimos N días', () => {
    const savings = {
      amountARSHistory: {
        old: { date: '01/06/2026', amount: 100, newTotal: 100 },
        recent: { date: '01/11/2026', amount: 200, newTotal: 300 },
      },
    };

    const result = buildSavingsArsTrace({
      savings,
      currentARS: 300,
      days: 90,
      now: new Date(2026, 10, 16),
    });

    expect(result.total).toBe(2);
    expect(result.truncated).toBe(true);
    expect(result.windowStartTs).toBe(new Date(2026, 7, 19).getTime());
    expect(result.windowEndTs).toBe(new Date(2026, 10, 16, 23, 59, 59, 999).getTime());
    expect(result.entries[0].ts).toBe(result.windowStartTs);
    expect(result.entries.map((entry) => entry.balance)).toEqual([100, 300]);
  });

  it('reconstruye el saldo de movimientos viejos sin newTotal', () => {
    const savings = {
      amountARSHistory: {
        a: { date: '01/11/2026', amount: 500 },
        b: { date: '02/11/2026', amount: -100 },
      },
    };

    const result = buildSavingsArsTrace({ savings, currentARS: 400, count: 10 });

    expect(result.entries.map((entry) => entry.balance)).toEqual([0, 500, 400]);
    expect(result.entries.map((entry) => entry.amount)).toEqual([null, 500, -100]);
  });

  it('traduce el source técnico cuando la entrada vieja no tiene descripción', () => {
    const savings = {
      amountARSHistory: {
        a: { date: '01/11/2026', amount: -100, newTotal: 900, source: 'manualAdjustment' },
      },
    };

    const result = buildSavingsArsTrace({ savings, currentARS: 900, count: 10 });

    expect(result.entries[1].label).toContain('Ajuste manual');
  });

  it('ignora entradas sin fecha o sin montos utilizables', () => {
    const savings = {
      amountARSHistory: {
        a: { amount: 100, newTotal: 100 },
        b: { date: '02/11/2026' },
      },
    };

    expect(buildSavingsArsTrace({ savings, currentARS: 0 }).entries).toEqual([]);
  });

  it('muestra el pago en el mes en que se hizo, no en la key del período', () => {
    const finances = { expenses: { 2026: { months: {} } }, incomes: {} };
    const creditCardPayments = {
      // Se pagó la tarjeta de octubre recién en noviembre.
      '2026-10': {
        totalPaid: 700,
        paymentDate: '2026-11-06T12:00:00.000Z',
        date: '6/11/2026',
      },
      '2026-09': {
        totalPaid: 600,
        paymentDate: '2026-09-06T12:00:00.000Z',
      },
      '2026-08': {
        totalPaid: 550,
        paymentDate: '2026-08-06T12:00:00.000Z',
      },
      '2026-07': {
        totalPaid: 650,
        paymentDate: '2026-07-06T12:00:00.000Z',
      },
    };

    const result = buildCategoryComparison({
      finances,
      creditCardPayments,
      currentYear: 2026,
      currentMonth: 11,
      rate: 1,
      today: new Date(2026, 10, 6),
      count: 3,
    });

    expect(result).toContainEqual({
      name: 'Tarjetas de credito',
      current: 700,
      average: 600,
    });
  });

  it('no esconde en Otras una categoría con promedio alto pero sin gasto actual', () => {
    const finances = {
      expenses: {
        2026: {
          months: {
            8: { data: [tx(500, '2/8/2026', 'B')] },
            9: { data: [tx(500, '2/9/2026', 'B')] },
            10: { data: [tx(500, '2/10/2026', 'B')] },
            11: {
              data: [
                tx(100, '2/11/2026', 'A'),
                tx(10, '2/11/2026', 'C'),
                tx(10, '2/11/2026', 'D'),
                tx(10, '2/11/2026', 'E'),
                tx(10, '2/11/2026', 'F'),
                tx(10, '2/11/2026', 'G'),
                tx(10, '2/11/2026', 'H'),
              ],
            },
          },
        },
      },
      incomes: {},
    };

    const result = buildCategoryComparison({
      finances,
      currentYear: 2026,
      currentMonth: 11,
      rate: 1,
      today: new Date(2026, 10, 6),
      count: 3,
    });

    expect(result.find((row) => row.name === 'B')).toEqual({
      name: 'B',
      current: 0,
      average: 500,
    });
    expect(result.find((row) => row.name === 'Otras').average).toBe(0);
  });

  it('excluye el pago de tarjeta y usa los últimos 3 pagos reales', () => {
    const finances = {
      expenses: {
        2026: {
          months: {
            11: {
              data: [
                tx(100, '2/11/2026', 'Supermercado'),
                {
                  amount: 750,
                  date: '2/11/2026',
                  category: 'Tarjetas de credito',
                  creditCardPayment: true,
                },
              ],
            },
          },
        },
      },
      incomes: {},
    };
    const creditCardPayments = {
      '2026-11': { totalPaid: 750 },
      '2026-10': { totalPaid: 600 },
      '2026-09': { totalPaid: 550 },
      '2026-08': { totalPaid: 650 },
    };

    const result = buildCategoryComparison({
      finances,
      creditCardPayments,
      currentYear: 2026,
      currentMonth: 11,
      rate: 1,
      today: new Date(2026, 10, 6),
      count: 3,
    });

    expect(result).toContainEqual({
      name: 'Tarjetas de credito',
      current: 750,
      average: 600,
    });
    expect(result.find((row) => row.name === 'Supermercado')).toMatchObject({
      current: 100,
      average: 0,
    });
  });

  it('calcula el compromiso futuro de cuotas en ARS', () => {
    const creditCards = {
      card1: {},
      transactions: {
        card1: {
          t1: { amount: 100, date: '15/2/2026', installments: 3, description: 'Compra - Cuota 1/3' },
          t2: { amount: 100, date: '15/3/2026', installments: 3, description: 'Compra - Cuota 2/3' },
          t3: { amount: 100, date: '15/4/2026', installments: 3, description: 'Compra - Cuota 3/3' },
        },
      },
    };

    const result = buildFutureCardCommitments({
      creditCards,
      currentYear: 2026,
      currentMonth: 2,
      today: new Date(2026, 1, 15),
      count: 3,
    });

    expect(result.map((month) => month.pending)).toEqual([0, 100, 100]);
    expect(result.map((month) => month.paid)).toEqual([0, 0, 0]);
  });

  it('marca en Pagado los meses que ya tienen un pago registrado', () => {
    const creditCards = {
      card1: {},
      transactions: {
        card1: {
          t1: { amount: 100, date: '15/3/2026', installments: 3, description: 'Compra - Cuota 1/3' },
          t2: { amount: 100, date: '15/4/2026', installments: 3, description: 'Compra - Cuota 2/3' },
        },
      },
    };
    const creditCardPayments = {
      '2026-02': { totalPaid: 750 },
    };

    const result = buildFutureCardCommitments({
      creditCards,
      creditCardPayments,
      today: new Date(2026, 1, 15),
      count: 3,
    });

    expect(result.map((month) => month.label)).toEqual(['Feb 26', 'Mar 26', 'Abr 26']);
    expect(result.map((month) => month.paid)).toEqual([750, 0, 0]);
    expect(result.map((month) => month.pending)).toEqual([0, 100, 100]);
  });

  it('termina la ventana de cuotas en el último mes con movimiento', () => {
    const creditCards = {
      card1: {},
      transactions: {
        card1: {
          t1: { amount: 100, date: '15/3/2026', installments: 3, description: 'Compra - Cuota 1/3' },
          t2: { amount: 100, date: '15/4/2026', installments: 3, description: 'Compra - Cuota 2/3' },
          t3: { amount: 100, date: '15/7/2026', installments: 3, description: 'Compra - Cuota 3/3' },
        },
      },
    };

    const result = buildFutureCardCommitments({
      creditCards,
      today: new Date(2026, 1, 15),
      count: 6,
    });

    expect(result.map((month) => month.label)).toEqual([
      'Feb 26', 'Mar 26', 'Abr 26', 'May 26', 'Jun 26', 'Jul 26',
    ]);
    expect(result.map((month) => month.pending)).toEqual([0, 100, 100, 0, 0, 100]);
  });

  it('suma aportes y retiros de todos los fondos', () => {
    const savingsFunds = {
      f1: {
        history: {
          a: { type: 'deposit', amount: 100, date: '10/1/2026' },
          b: { type: 'withdrawal', amount: 30, date: '15/1/2026' },
        },
      },
      f2: {
        history: {
          c: { type: 'deposit', amount: 50, date: '20/1/2026' },
        },
      },
    };

    const result = buildFundsFlow({
      savingsFunds,
      currentYear: 2026,
      currentMonth: 1,
      count: 1,
    });

    expect(result[0]).toMatchObject({ deposits: 150, withdrawals: 30 });
  });

  it('convierte las cuotas en USD con el dólar de la compra', () => {
    const creditCards = {
      card1: {},
      transactions: {
        card1: {
          t1: {
            amount: 0,
            amountUSD: 10,
            valorUSD: 1000,
            date: '15/2/2026',
            installments: 2,
            currency: 'USD',
            description: 'Compra USD - Cuota 1/2',
          },
          t2: {
            amount: 0,
            amountUSD: 10,
            valorUSD: 1000,
            date: '15/3/2026',
            installments: 2,
            currency: 'USD',
            description: 'Compra USD - Cuota 2/2',
          },
        },
      },
    };

    const result = buildFutureCardCommitments({
      creditCards,
      currentYear: 2026,
      currentMonth: 2,
      today: new Date(2026, 1, 15),
      count: 2,
    });

    expect(result.map((month) => month.pending)).toEqual([0, 10000]);
  });
});
