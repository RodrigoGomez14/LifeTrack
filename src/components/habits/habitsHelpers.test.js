import { computeHabitStreaks, parseHabitDateKey } from './habitsHelpers';

const today = new Date(2026, 9, 27);

const completion = (habitId) => ({ [habitId]: { completedAt: '2026-10-27T10:00:00.000Z' } });

const completedFor = (habitId, days) => Object.fromEntries(
  days.map((day) => [`2026-10-${String(day).padStart(2, '0')}`, completion(habitId)])
);

describe('parseHabitDateKey', () => {
  it('parsea YYYY-MM-DD como fecha local, no UTC', () => {
    const date = parseHabitDateKey('2026-10-26');
    expect(date.getFullYear()).toBe(2026);
    expect(date.getMonth()).toBe(9);
    expect(date.getDate()).toBe(26);
  });

  it('devuelve null para claves inválidas', () => {
    expect(parseHabitDateKey('')).toBeNull();
    expect(parseHabitDateKey('no-es-fecha')).toBeNull();
  });
});

describe('computeHabitStreaks', () => {
  it('cuenta la racha actual de hoy hacia atrás', () => {
    const result = computeHabitStreaks('h1', completedFor('h1', [25, 26, 27]), today);
    expect(result.current).toBe(3);
    expect(result.longest).toBe(3);
    expect(result.total).toBe(3);
  });

  it('acepta una racha que termina ayer', () => {
    const result = computeHabitStreaks('h1', completedFor('h1', [24, 25, 26]), today);
    expect(result.current).toBe(3);
  });

  it('devuelve 0 si la última completion es más vieja que ayer', () => {
    const result = computeHabitStreaks('h1', completedFor('h1', [20, 21, 22]), today);
    expect(result.current).toBe(0);
    expect(result.longest).toBe(3);
  });

  it('calcula la racha más larga aunque no sea la actual', () => {
    const result = computeHabitStreaks('h1', completedFor('h1', [1, 2, 3, 4, 5, 26, 27]), today);
    expect(result.current).toBe(2);
    expect(result.longest).toBe(5);
  });

  it('ignora completions de otros hábitos', () => {
    const completed = {
      ...completedFor('h1', [26, 27]),
      ...completedFor('h2', [1, 2, 3, 4, 5]),
    };
    const result = computeHabitStreaks('h1', completed, today);
    expect(result.current).toBe(2);
    expect(result.longest).toBe(2);
    expect(result.total).toBe(2);
  });

  it('sin completions devuelve todo en 0', () => {
    expect(computeHabitStreaks('h1', {}, today)).toEqual({ current: 0, longest: 0, total: 0 });
  });
});
