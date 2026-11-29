import { addMonthsClamped, splitInstallments } from './installmentHelpers';

describe('addMonthsClamped', () => {
  it('no desborda fin de mes (31/01 + 1 mes = 28/02)', () => {
    const result = addMonthsClamped(new Date(2026, 0, 31), 1);
    expect(result.getFullYear()).toBe(2026);
    expect(result.getMonth()).toBe(1);
    expect(result.getDate()).toBe(28);
  });

  it('respeta el 29 de febrero en año bisiesto', () => {
    const result = addMonthsClamped(new Date(2028, 0, 31), 1);
    expect(result.getMonth()).toBe(1);
    expect(result.getDate()).toBe(29);
  });

  it('mantiene el día cuando el mes destino lo tiene', () => {
    const result = addMonthsClamped(new Date(2026, 0, 15), 2);
    expect(result.getMonth()).toBe(2);
    expect(result.getDate()).toBe(15);
  });

  it('cruza el año correctamente', () => {
    const result = addMonthsClamped(new Date(2026, 10, 30), 3);
    expect(result.getFullYear()).toBe(2027);
    expect(result.getMonth()).toBe(1);
    expect(result.getDate()).toBe(28);
  });
});

describe('splitInstallments', () => {
  it('la suma de las cuotas coincide exactamente con el total', () => {
    const parts = splitInstallments(100, 3);
    expect(parts).toEqual([33.33, 33.33, 33.34]);
    expect(parts.reduce((sum, part) => sum + part, 0)).toBeCloseTo(100, 2);
  });

  it('maneja montos chicos sin perder el último centavo', () => {
    const parts = splitInstallments(0.01, 2);
    expect(parts).toEqual([0, 0.01]);
  });

  it('con una sola cuota devuelve el total', () => {
    expect(splitInstallments(1234.56, 1)).toEqual([1234.56]);
  });

  it('con monto 0 devuelve cuotas en 0', () => {
    expect(splitInstallments(0, 6)).toEqual([0, 0, 0, 0, 0, 0]);
  });
});
