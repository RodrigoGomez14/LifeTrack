import { isSafeInternalPath } from './paths';

describe('isSafeInternalPath', () => {
  it('acepta paths internos con query', () => {
    expect(isSafeInternalPath('/finanzas/gastos?mes=10')).toBe(true);
    expect(isSafeInternalPath('/plantas/abc')).toBe(true);
    expect(isSafeInternalPath('/')).toBe(true);
  });

  it('rechaza protocol-relative y URLs externas', () => {
    expect(isSafeInternalPath('//evil.com')).toBe(false);
    expect(isSafeInternalPath('https://evil.com')).toBe(false);
    // eslint-disable-next-line no-script-url
    expect(isSafeInternalPath('javascript:alert(1)')).toBe(false);
  });

  it('rechaza backslashes y valores no string', () => {
    expect(isSafeInternalPath('/\\evil.com')).toBe(false);
    expect(isSafeInternalPath(null)).toBe(false);
    expect(isSafeInternalPath({})).toBe(false);
  });
});
