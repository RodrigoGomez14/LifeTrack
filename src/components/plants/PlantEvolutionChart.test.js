import { buildStageBandSegments, getDayIndexFromDate, getDayIndexFromX, getDaysAgoLabel, splitGapSeries } from './PlantEvolutionChart';

describe('getDayIndexFromX — click en el gráfico de evolución', () => {
  it('mapea el extremo izquierdo al primer día', () => {
    expect(getDayIndexFromX(0, 100, 1, 6, 6)).toBe(0);
  });

  it('mapea el extremo derecho al último día', () => {
    expect(getDayIndexFromX(100, 100, 1, 6, 6)).toBe(5);
  });

  it('redondea al día más cercano', () => {
    // x=20 sobre 100 px con eje 1..6 → valor 2 → índice 1.
    expect(getDayIndexFromX(20, 100, 1, 6, 6)).toBe(1);
  });

  it('mapea el día con regulación al mismo índice que su medición', () => {
    // El eje 1..6 no tiene offset: x=40% cae en el valor 3 → índice 2.
    expect(getDayIndexFromX(40, 100, 1, 6, 6)).toBe(2);
  });

  it('devuelve null si no hay área de trazado', () => {
    expect(getDayIndexFromX(10, 0, 1, 6, 6)).toBeNull();
  });
});

describe('getDayIndexFromDate — día seleccionado con el teclado', () => {
  const chartStartTs = Date.UTC(2026, 0, 1, 12);

  it('mapea el primer y el último día al índice del eje', () => {
    expect(getDayIndexFromDate(new Date(2026, 0, 1), chartStartTs)).toBe(0);
    expect(getDayIndexFromDate(new Date(2026, 0, 5), chartStartTs)).toBe(4);
  });

  it('devuelve null si la fecha o el inicio del gráfico no son válidos', () => {
    expect(getDayIndexFromDate(null, chartStartTs)).toBeNull();
    expect(getDayIndexFromDate(new Date(2026, 0, 1), null)).toBeNull();
    expect(getDayIndexFromDate(new Date('invalid'), chartStartTs)).toBeNull();
  });
});

describe('buildStageBandSegments — tonos por semana de etapa', () => {
  it('parte una etapa de 15 días en 7 + 7 + 1 alternando tonos', () => {
    expect(buildStageBandSegments({ start: 1, end: 16 })).toEqual([
      { start: 1, end: 8, tone: 0 },
      { start: 8, end: 15, tone: 1 },
      { start: 15, end: 16, tone: 0 },
    ]);
  });

  it('una etapa de 7 días queda en un solo tono', () => {
    expect(buildStageBandSegments({ start: 10, end: 17 })).toEqual([
      { start: 10, end: 17, tone: 0 },
    ]);
  });

  it('no genera tramos para bandas vacías o inválidas', () => {
    expect(buildStageBandSegments({ start: 5, end: 5 })).toEqual([]);
    expect(buildStageBandSegments({ start: 10, end: 5 })).toEqual([]);
  });

  it('cubre la banda sin huecos y respeta el final exacto', () => {
    const segments = buildStageBandSegments({ start: 2, end: 20 });
    expect(segments[segments.length - 1].end).toBe(20);
    expect(
      segments.every((segment, index) => index === 0 || segment.start === segments[index - 1].end)
    ).toBe(true);
  });
});

describe('getDaysAgoLabel — tiempo transcurrido en el tooltip', () => {
  const now = new Date(2026, 10, 9, 18).getTime();

  it('marca el día actual como hoy', () => {
    expect(getDaysAgoLabel(Date.UTC(2026, 10, 9, 12), now)).toBe('hoy');
  });

  it('completa una semana con el formato corto', () => {
    expect(getDaysAgoLabel(Date.UTC(2026, 10, 1, 12), now)).toBe('hace 8d (1S)');
  });

  it('no muestra la semana antes de los 7 días', () => {
    expect(getDaysAgoLabel(Date.UTC(2026, 10, 4, 12), now)).toBe('hace 5d');
  });

  it('devuelve vacío si el timestamp no es válido', () => {
    expect(getDaysAgoLabel(null, now)).toBe('');
  });
});

describe('splitGapSeries — días sin log punteados', () => {
  it('con todos los días medidos no dibuja ningún tramo punteado', () => {
    expect(splitGapSeries([1, 2, 3], [true, true, true])).toEqual({
      solid: [1, 2, 3],
      dashed: [null, null, null],
    });
  });

  it('un hueco interno queda sólo en la serie punteada, con sus extremos', () => {
    expect(splitGapSeries([1, 2, 3], [true, false, true])).toEqual({
      solid: [1, null, 3],
      dashed: [1, 2, 3],
    });
  });

  it('no inventa tramos fuera de la primera y la última medición', () => {
    expect(splitGapSeries([null, 1, 2, 3, null], [false, true, false, true, false])).toEqual({
      solid: [null, 1, null, 3, null],
      dashed: [null, 1, 2, 3, null],
    });
  });

  it('un solo día medido no genera línea punteada', () => {
    expect(splitGapSeries([null, 5, null], [false, true, false])).toEqual({
      solid: [null, 5, null],
      dashed: [null, null, null],
    });
  });

  it('conserva el cero como valor medido', () => {
    expect(splitGapSeries([0, 2, 0], [true, false, true])).toEqual({
      solid: [0, null, 0],
      dashed: [0, 2, 0],
    });
  });
});
