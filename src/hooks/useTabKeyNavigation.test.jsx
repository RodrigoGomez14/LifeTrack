import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';

import { useTabKeyNavigation } from './useTabKeyNavigation';

const Harness = ({ enabled = true, onTab }) => {
  useTabKeyNavigation({ enabled, onTab });

  return (
    <>
      <input aria-label="Buscar" />
      <div role="dialog">
        <button type="button">Dentro del dialog</button>
      </div>
    </>
  );
};

const setup = (props = {}) => {
  const onTab = jest.fn(() => true);
  render(<Harness onTab={onTab} {...props} />);
  return onTab;
};

const pressTab = (target = window, init = {}) => fireEvent.keyDown(target, { key: 'Tab', ...init });

describe('useTabKeyNavigation', () => {
  it('delega Tab como dirección 1 y bloquea el foco nativo', () => {
    const onTab = setup();

    const notPrevented = pressTab();

    expect(onTab).toHaveBeenCalledWith(1, expect.anything());
    expect(notPrevented).toBe(false);
  });

  it('delega Shift+Tab como dirección -1', () => {
    const onTab = setup();

    pressTab(window, { shiftKey: true });

    expect(onTab).toHaveBeenCalledWith(-1, expect.anything());
  });

  it('deja pasar Tab si el handler no lo maneja', () => {
    const onTab = jest.fn(() => false);
    render(<Harness onTab={onTab} />);

    const notPrevented = pressTab();

    expect(onTab).toHaveBeenCalled();
    expect(notPrevented).toBe(true);
  });

  it('no se activa con Ctrl/Cmd/Alt+Tab', () => {
    const onTab = setup();

    pressTab(window, { ctrlKey: true });
    pressTab(window, { metaKey: true });
    pressTab(window, { altKey: true });

    expect(onTab).not.toHaveBeenCalled();
  });

  it('no repite con la tecla mantenida', () => {
    const onTab = setup();

    pressTab(window, { repeat: true });

    expect(onTab).not.toHaveBeenCalled();
  });

  it('no se activa mientras se escribe en un input', () => {
    const onTab = setup();

    pressTab(screen.getByLabelText('Buscar'));

    expect(onTab).not.toHaveBeenCalled();
  });

  it('no se activa dentro de un dialog abierto', () => {
    const onTab = setup();

    pressTab(screen.getByText('Dentro del dialog'));

    expect(onTab).not.toHaveBeenCalled();
  });

  it('no se activa cuando está deshabilitado', () => {
    const onTab = setup({ enabled: false });

    pressTab();

    expect(onTab).not.toHaveBeenCalled();
  });
});
