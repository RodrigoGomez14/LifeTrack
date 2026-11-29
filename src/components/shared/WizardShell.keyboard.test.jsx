import React from 'react';
import { render, fireEvent, act, screen } from '@testing-library/react';
import WizardShell from './WizardShell';
import { isWizardOpen } from '../../utils/keyboard';

jest.mock('../../hooks/useIsDesktop', () => ({ useIsDesktop: () => true }));

const Checkbox = ({ onToggle, selected = true }) => (
  <div
    data-wizard-selectable
    role="checkbox"
    aria-checked={selected}
    tabIndex={0}
    onKeyDown={(event) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        onToggle();
      }
    }}
  >
    Planta 1
  </div>
);

test('Enter sobre el primer checkbox no lo activa: avanza el wizard', () => {
  jest.useFakeTimers();
  const onEnter = jest.fn();
  const onToggle = jest.fn();

  render(
    <WizardShell onClose={() => {}} onEnter={onEnter}>
      <Checkbox onToggle={onToggle} selected />
    </WizardShell>
  );

  act(() => {
    jest.runAllTimers();
  });

  // El wizard mueve el foco real al checkbox; lo verificamos disparando el
  // keydown sobre el elemento activo.
  // eslint-disable-next-line testing-library/no-node-access
  fireEvent.keyDown(document.activeElement, { key: 'Enter' });

  expect(onEnter).toHaveBeenCalledTimes(1);
  expect(onToggle).not.toHaveBeenCalled();
  jest.useRealTimers();
});

test('Sin selección previa, el foco va al primer checkbox', () => {
  jest.useFakeTimers();
  const onEnter = jest.fn();
  const onToggle = jest.fn();

  render(
    <WizardShell onClose={() => {}} onEnter={onEnter}>
      <Checkbox onToggle={onToggle} selected={false} />
    </WizardShell>
  );

  act(() => {
    jest.runAllTimers();
  });

  // eslint-disable-next-line testing-library/no-node-access
  fireEvent.keyDown(document.activeElement, { key: 'Enter' });

  expect(onToggle).toHaveBeenCalledTimes(1);
  expect(onEnter).not.toHaveBeenCalled();
  jest.useRealTimers();
});

test('ArrowDown/ArrowUp mueven el foco entre las opciones del wizard', () => {
  jest.useFakeTimers();

  render(
    <WizardShell onClose={() => {}}>
      <div data-wizard-selectable role="radio" aria-checked tabIndex={0}>Opción 1</div>
      <div data-wizard-selectable role="radio" aria-checked={false} tabIndex={0}>Opción 2</div>
    </WizardShell>
  );

  act(() => {
    jest.runAllTimers();
  });

  const first = screen.getByText('Opción 1');
  const second = screen.getByText('Opción 2');

  expect(document.activeElement).toBe(first);

  fireEvent.keyDown(first, { key: 'ArrowDown' });
  expect(document.activeElement).toBe(second);

  fireEvent.keyDown(second, { key: 'ArrowUp' });
  expect(document.activeElement).toBe(first);

  jest.useRealTimers();
});

test('sin foco en la lista, ArrowDown parte de la opción marcada por defecto', () => {
  jest.useFakeTimers();

  render(
    <WizardShell onClose={() => {}}>
      <div data-wizard-selectable role="radio" aria-checked tabIndex={0}>Opción 1</div>
      <div data-wizard-selectable role="radio" aria-checked={false} tabIndex={0}>Opción 2</div>
    </WizardShell>
  );

  act(() => {
    jest.runAllTimers();
    document.activeElement.blur();
  });

  fireEvent.keyDown(document.body, { key: 'ArrowDown' });

  expect(document.activeElement).toBe(screen.getByText('Opción 2'));

  jest.useRealTimers();
});

test('Esc en la pantalla de éxito cierra el wizard con onClose', () => {
  jest.useFakeTimers();
  const onClose = jest.fn();

  render(
    <WizardShell onClose={onClose}>
      <div>¡Listo!</div>
    </WizardShell>
  );

  fireEvent.keyDown(document.body, { key: 'Escape' });

  // El cierre se anima antes de navegar: onClose corre al terminar la salida.
  act(() => {
    jest.runAllTimers();
  });

  expect(onClose).toHaveBeenCalledTimes(1);
  jest.useRealTimers();
});

test('Delete en un numpad no dispara el atajo "volver" de la página de fondo', () => {
  const goBack = jest.fn();
  const onBackKey = (event) => {
    if (event.key === 'Delete' && !isWizardOpen()) goBack();
  };
  window.addEventListener('keydown', onBackKey);

  try {
    render(
      <WizardShell onClose={() => {}}>
        <button type="button">7</button>
      </WizardShell>
    );

    fireEvent.keyDown(screen.getByText('7'), { key: 'Delete' });
  } finally {
    window.removeEventListener('keydown', onBackKey);
  }

  expect(goBack).not.toHaveBeenCalled();
});

test('el botón Close del header dispara el cierre del wizard (bare)', () => {
  jest.useFakeTimers();
  const onClose = jest.fn();

  render(
    <WizardShell bare onClose={onClose}>
      <button type="button" aria-label="Cerrar">
        <span data-testid="CloseIcon" />
      </button>
    </WizardShell>
  );

  fireEvent.click(screen.getByLabelText('Cerrar'));

  act(() => {
    jest.runAllTimers();
  });

  expect(onClose).toHaveBeenCalledTimes(1);
  jest.useRealTimers();
});

test('mientras busy, el loader bloquea Enter, Escape y el cierre', () => {
  const onEnter = jest.fn();
  const onBack = jest.fn();
  const onClose = jest.fn();

  const { rerender } = render(
    <WizardShell busy onBack={onBack} onClose={onClose} onEnter={onEnter}>
      <div>Contenido</div>
    </WizardShell>
  );

  expect(screen.getByRole('status')).toHaveTextContent('Guardando...');

  fireEvent.keyDown(document.body, { key: 'Enter' });
  fireEvent.keyDown(document.body, { key: 'Escape' });

  expect(onEnter).not.toHaveBeenCalled();
  expect(onBack).not.toHaveBeenCalled();
  expect(onClose).not.toHaveBeenCalled();

  rerender(
    <WizardShell busy={false} onBack={onBack} onClose={onClose} onEnter={onEnter}>
      <div>Contenido</div>
    </WizardShell>
  );

  expect(screen.queryByRole('status')).not.toBeInTheDocument();
  fireEvent.keyDown(document.body, { key: 'Enter' });
  expect(onEnter).toHaveBeenCalledTimes(1);
});
