import { fireEvent, renderHook } from '@testing-library/react';
import { useNumericKeypad } from './useNumericKeypad';

const setup = ({ value = '123', active = true } = {}) => {
  const onChange = jest.fn();
  renderHook(() => useNumericKeypad({ value, onChange, active }));
  return onChange;
};

describe('useNumericKeypad — borrar con el teclado físico', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('Backspace borra el último dígito', () => {
    const onChange = setup();

    fireEvent.keyDown(window, { key: 'Backspace' });

    expect(onChange).toHaveBeenCalledWith('12');
  });

  it('Delete también borra el último dígito (teclados de Windows/numpad)', () => {
    const onChange = setup();

    fireEvent.keyDown(window, { key: 'Delete' });

    expect(onChange).toHaveBeenCalledWith('12');
  });

  it('no intercepta Delete dentro de un campo de texto', () => {
    const onChange = setup();
    const input = document.createElement('input');
    document.body.appendChild(input);

    fireEvent.keyDown(input, { key: 'Delete' });

    expect(onChange).not.toHaveBeenCalled();
  });
});
