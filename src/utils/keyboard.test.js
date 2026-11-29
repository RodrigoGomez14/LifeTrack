import { findClosestInDirection, isWizardOpen } from './keyboard';

const item = (id, left, top, width = 100, height = 100) => ({
  id,
  getBoundingClientRect: () => ({
    left,
    top,
    width,
    height,
    right: left + width,
    bottom: top + height,
  }),
});

// Grilla de 3 columnas × 2 filas.
const grid = () => {
  const a0 = item('a0', 0, 0);
  const a1 = item('a1', 110, 0);
  const a2 = item('a2', 220, 0);
  const b0 = item('b0', 0, 110);
  const b1 = item('b1', 110, 110);
  const b2 = item('b2', 220, 110);
  return { a0, a1, a2, b0, b1, b2, items: [a0, a1, a2, b0, b1, b2] };
};

describe('findClosestInDirection', () => {
  it('mueve a la derecha dentro de la misma fila', () => {
    const { a0, a1, items } = grid();
    expect(findClosestInDirection(items, a0, 'right')).toBe(a1);
  });

  it('mueve a la izquierda dentro de la misma fila', () => {
    const { a1, a0, items } = grid();
    expect(findClosestInDirection(items, a1, 'left')).toBe(a0);
  });

  it('mueve hacia abajo a la misma columna', () => {
    const { a1, b1, items } = grid();
    expect(findClosestInDirection(items, a1, 'down')).toBe(b1);
  });

  it('mueve hacia arriba a la misma columna', () => {
    const { b1, a1, items } = grid();
    expect(findClosestInDirection(items, b1, 'up')).toBe(a1);
  });

  it('no cruza al otro extremo de la fila al llegar al borde', () => {
    const { a2, items } = grid();
    expect(findClosestInDirection(items, a2, 'right')).toBeNull();
  });

  it('no baja si no queda nada debajo', () => {
    const { b0, items } = grid();
    expect(findClosestInDirection(items, b0, 'down')).toBeNull();
  });

  it('ignora elementos sin tamaño renderizado', () => {
    const { a0, a1, items } = grid();
    const hidden = item('hidden', 110, 0, 0, 0);
    expect(findClosestInDirection([...items, hidden], a0, 'right')).toBe(a1);
  });

  it('devuelve null con una dirección inválida', () => {
    const { a0, items } = grid();
    expect(findClosestInDirection(items, a0, 'diagonal')).toBeNull();
  });
});

describe('isWizardOpen', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('es false cuando no hay ningún wizard montado', () => {
    expect(isWizardOpen()).toBe(false);
  });

  it('es true mientras haya una raíz de wizard en el DOM', () => {
    const root = document.createElement('div');
    root.setAttribute('data-wizard-root', '');
    document.body.appendChild(root);

    expect(isWizardOpen()).toBe(true);
  });
});
