import {
  formatMeasurementDigits,
  measurementToNumber,
  onlyDigits,
} from './measurements';

describe('entrada de mediciones sin coma manual', () => {
  it('ubica la coma de pH, pH regulado y EC en el primer dígito', () => {
    expect(formatMeasurementDigits('5', 'ph')).toBe('5');
    expect(formatMeasurementDigits('55', 'ph')).toBe('5,5');
    expect(formatMeasurementDigits('556', 'ph')).toBe('5,56');
    expect(formatMeasurementDigits('5678', 'ph')).toBe('5,67');

    expect(formatMeasurementDigits('610', 'phReg')).toBe('6,10');
    expect(formatMeasurementDigits('065', 'phReg')).toBe('0,65');

    expect(formatMeasurementDigits('067', 'ec')).toBe('0,67');
    expect(formatMeasurementDigits('14', 'ec')).toBe('1,4');
  });

  it('mantiene PPM como entero de hasta 4 cifras', () => {
    expect(formatMeasurementDigits('340', 'ppm')).toBe('340');
    expect(formatMeasurementDigits('1200', 'ppm')).toBe('1200');
    expect(formatMeasurementDigits('0340', 'ppm')).toBe('340');
    expect(formatMeasurementDigits('12000', 'ppm')).toBe('1200');
  });

  it('usa 2 cifras enteras en la temperatura y luego decimales', () => {
    expect(formatMeasurementDigits('1', 'waterTemp')).toBe('1');
    expect(formatMeasurementDigits('19', 'waterTemp')).toBe('19');
    expect(formatMeasurementDigits('193', 'waterTemp')).toBe('19,3');
    expect(formatMeasurementDigits('1935', 'waterTemp')).toBe('19,35');
    expect(formatMeasurementDigits('0935', 'waterTemp')).toBe('9,35');
    expect(formatMeasurementDigits('005', 'waterTemp')).toBe('0,5');
  });

  it('toma los dígitos de un valor ya formateado (backspace)', () => {
    expect(onlyDigits('5,56')).toBe('556');
    expect(onlyDigits('19,3')).toBe('193');
    expect(formatMeasurementDigits(onlyDigits('19,3').slice(0, -1), 'waterTemp')).toBe('19');
  });

  it('convierte el valor mostrado al número que se guarda', () => {
    expect(measurementToNumber('5,56')).toBe(5.56);
    expect(measurementToNumber('19,3')).toBe(19.3);
    expect(measurementToNumber('340')).toBe(340);
    expect(measurementToNumber('')).toBe(null);
  });
});
