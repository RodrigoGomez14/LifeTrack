import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';

import { paths } from './paths';
import { useCurrentRoute } from './useCurrentRoute';
import { useDrawerTabNavigation } from './useDrawerTabNavigation';

const Harness = ({ enabled = true }) => {
  const { route } = useCurrentRoute();
  useDrawerTabNavigation({ enabled, route });
  const location = useLocation();

  return (
    <>
      <span data-testid="path">{location.pathname}</span>
      <input aria-label="Buscar" />
      <div role="dialog">
        <button type="button">Dentro del dialog</button>
      </div>
      <a data-drawer-module="expenses" href={paths.expenses}>Gastos</a>
    </>
  );
};

const renderAt = (path, options = {}) => render(
  <MemoryRouter initialEntries={[path]}>
    <Harness {...options} />
  </MemoryRouter>
);

const pressTab = (target = window, init = {}) => fireEvent.keyDown(target, { key: 'Tab', ...init });

describe('useDrawerTabNavigation', () => {
  it('avanza al módulo siguiente del Drawer', () => {
    renderAt(paths.home);

    pressTab();

    expect(screen.getByTestId('path')).toHaveTextContent(paths.expenses);
  });

  it('da la vuelta al llegar al final', () => {
    renderAt(paths.habits);

    pressTab();

    expect(screen.getByTestId('path')).toHaveTextContent(paths.home);
  });

  it('retrocede con Shift+Tab y da la vuelta al principio', () => {
    renderAt(paths.home);

    pressTab(window, { shiftKey: true });

    expect(screen.getByTestId('path')).toHaveTextContent(paths.habits);
  });

  it('deja el foco en el ítem del Drawer del módulo destino', async () => {
    renderAt(paths.home);

    pressTab();

    await waitFor(() => expect(screen.getByText('Gastos')).toHaveFocus());
  });

  it('no se activa en detalles (solo en pantallas madre)', () => {
    renderAt(paths.card('card-1'));

    pressTab();

    expect(screen.getByTestId('path')).toHaveTextContent(paths.card('card-1'));
  });

  it('no se activa en wizards', () => {
    renderAt(paths.transactionNew);

    pressTab();

    expect(screen.getByTestId('path')).toHaveTextContent(paths.transactionNew);
  });

  it('no se activa en mobile', () => {
    renderAt(paths.home, { enabled: false });

    pressTab();

    expect(screen.getByTestId('path')).toHaveTextContent(paths.home);
  });

  it('ignora Ctrl/Cmd/Alt+Tab', () => {
    renderAt(paths.home);

    pressTab(window, { ctrlKey: true });
    pressTab(window, { metaKey: true });
    pressTab(window, { altKey: true });

    expect(screen.getByTestId('path')).toHaveTextContent(paths.home);
  });

  it('no pisa Tab mientras se escribe en un input', () => {
    renderAt(paths.home);

    pressTab(screen.getByLabelText('Buscar'));

    expect(screen.getByTestId('path')).toHaveTextContent(paths.home);
  });

  it('no navega por debajo de un dialog abierto', () => {
    renderAt(paths.home);

    pressTab(screen.getByText('Dentro del dialog'));

    expect(screen.getByTestId('path')).toHaveTextContent(paths.home);
  });
});
