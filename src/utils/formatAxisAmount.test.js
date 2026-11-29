import { formatAxisAmount } from '../utils';

describe('formatAxisAmount', () => {
  it('usa M para millones en vez de miles de miles', () => {
    expect(formatAxisAmount(6000000)).toBe('$6M');
    expect(formatAxisAmount(5500000)).toBe('$5.5M');
    expect(formatAxisAmount(1300000)).toBe('$1.3M');
  });

  it('mantiene k para miles y no abrevia de más', () => {
    expect(formatAxisAmount(600000)).toBe('$600k');
    expect(formatAxisAmount(1000)).toBe('$1k');
    expect(formatAxisAmount(999)).toBe('$999');
    expect(formatAxisAmount(0)).toBe('$0');
  });

  it('soporta negativos y dólares', () => {
    expect(formatAxisAmount(-1300000)).toBe('-$1.3M');
    expect(formatAxisAmount(1200000, true)).toBe('USD 1.2M');
  });
});
