import {
  getCategoryTotals,
  getMonthTotals,
  getTransactionArs,
  getTransactionUsd,
  isTransactionVisible,
} from './aggregate';

const today = new Date(2026, 9, 27);
today.setHours(0, 0, 0, 0);

const month = (data) => ({ data });

describe('getTransactionArs / getTransactionUsd', () => {
  it('convierte un gasto USD con el valor de la transacción', () => {
    const tx = { currency: 'USD', amount: 0, amountUSD: 10, valorUSD: 1000 };
    expect(getTransactionArs(tx, 2000)).toBe(10000);
    expect(getTransactionUsd(tx, 2000)).toBe(10);
  });

  it('usa la cotización de fallback si falta valorUSD', () => {
    const tx = { currency: 'USD', amountUSD: 10 };
    expect(getTransactionArs(tx, 1200)).toBe(12000);
    expect(getTransactionUsd(tx, 1200)).toBe(10);
  });

  it('resta el refund en ARS y lo convierte a USD', () => {
    const tx = { amount: 1000, refundAmount: 200, valorUSD: 1000 };
    expect(getTransactionArs(tx, 9999)).toBe(800);
    expect(getTransactionUsd(tx, 9999)).toBe(0.8);
  });

  it('para ARS usa amount y no amountUSD', () => {
    const tx = { amount: 5000, amountUSD: 5, valorUSD: 1000 };
    expect(getTransactionArs(tx)).toBe(5000);
    expect(getTransactionUsd(tx)).toBe(5);
  });
});

describe('isTransactionVisible', () => {
  it('oculta hiddenFromList y excludeFromTotal por defecto', () => {
    expect(isTransactionVisible({ hiddenFromList: true })).toBe(false);
    expect(isTransactionVisible({ excludeFromTotal: true })).toBe(false);
  });

  it('puede incluirlos explícitamente', () => {
    expect(isTransactionVisible({ hiddenFromList: true }, { includeHidden: true })).toBe(true);
  });

  it('excluye fechas futuras salvo que se pidan', () => {
    expect(isTransactionVisible({ date: '28/10/2026' }, { today })).toBe(false);
    expect(isTransactionVisible({ date: '26/10/2026' }, { today })).toBe(true);
    expect(isTransactionVisible({ date: '28/10/2026' }, { today, includeFuture: true })).toBe(true);
  });

  it('tolera fechas inválidas', () => {
    expect(isTransactionVisible({ date: 'no-es-fecha' }, { today })).toBe(true);
  });
});

describe('getMonthTotals', () => {
  it('suma ARS y USD incluyendo transacciones en dólares', () => {
    const totals = getMonthTotals(month([
      { amount: 100, valorUSD: 1000 },
      { currency: 'USD', amountUSD: 10, valorUSD: 1000 },
    ]), { today });

    expect(totals.ars).toBe(10100);
    expect(totals.usd).toBe(10.1);
    expect(totals.count).toBe(2);
  });

  it('no cuenta ocultos, excluidos ni futuros', () => {
    const totals = getMonthTotals(month([
      { amount: 100, date: '27/10/2026' },
      { amount: 200, hiddenFromList: true },
      { amount: 300, excludeFromTotal: true },
      { amount: 400, date: '28/10/2026' },
    ]), { today });

    expect(totals.ars).toBe(100);
    expect(totals.count).toBe(1);
  });
});

describe('getCategoryTotals', () => {
  it('agrupa por categoría con USD convertido y subtotales', () => {
    const result = getCategoryTotals(month([
      { amount: 1000, category: 'Supermercado', subcategory: 'Coto' },
      { currency: 'USD', amountUSD: 5, valorUSD: 1000, category: 'Supermercado' },
      { amount: 500, category: 'Transporte' },
      { amount: 999, category: 'Oculto', hiddenFromList: true },
    ]), { today });

    expect(result.total).toBe(6500);
    expect(result.categoryData.Supermercado.total).toBe(6000);
    expect(result.categoryData.Supermercado.subcategories.Coto).toBe(1000);
    expect(result.sorted[0][0]).toBe('Supermercado');
    expect(result.categoryData.Oculto).toBeUndefined();
  });
});
