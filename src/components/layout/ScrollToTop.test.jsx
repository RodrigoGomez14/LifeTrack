import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, useNavigate } from 'react-router-dom';
import ScrollToTop from './ScrollToTop';
import { backNavigationState } from '../../navigation/backNavigation';

jest.mock('../../navigation/useCurrentRoute', () => {
  const { useLocation } = require('react-router-dom');
  return {
    useCurrentRoute: () => {
      const location = useLocation();
      return { location, route: { wizard: false }, params: {} };
    },
  };
});

let scrollY = 0;

const setScroll = (value) => {
  scrollY = value;
  fireEvent.scroll(window);
};

const Harness = () => {
  const navigate = useNavigate();
  return (
    <>
      <ScrollToTop />
      <button onClick={() => navigate('/b')}>go b</button>
      <button onClick={() => navigate('/a', { state: backNavigationState() })}>
        internal back
      </button>
      <button onClick={() => navigate(-1)}>browser back</button>
    </>
  );
};

const renderAt = (path) => render(
  <MemoryRouter initialEntries={[path]}>
    <Harness />
  </MemoryRouter>,
);

beforeEach(() => {
  scrollY = 0;
  Object.defineProperty(window, 'scrollY', {
    configurable: true,
    get: () => scrollY,
  });
  window.scrollTo = jest.fn((_x, y) => {
    scrollY = y;
    fireEvent.scroll(window);
  });
});

describe('ScrollToTop', () => {
  it('arranca arriba en una pantalla nueva', () => {
    renderAt('/a');
    expect(window.scrollTo).toHaveBeenLastCalledWith(0, 0);

    setScroll(320);
    window.scrollTo.mockClear();
    fireEvent.click(screen.getByText('go b'));

    expect(window.scrollTo).toHaveBeenLastCalledWith(0, 0);
  });

  it('restaura la posición al volver con el historial (POP)', () => {
    renderAt('/a');
    setScroll(320);

    fireEvent.click(screen.getByText('go b'));
    setScroll(120);
    window.scrollTo.mockClear();

    fireEvent.click(screen.getByText('browser back'));

    expect(window.scrollTo).toHaveBeenLastCalledWith(0, 320);
  });

  it('restaura la última posición de la ruta en un atrás interno', () => {
    renderAt('/a');
    setScroll(280);

    fireEvent.click(screen.getByText('go b'));
    setScroll(90);
    window.scrollTo.mockClear();

    fireEvent.click(screen.getByText('internal back'));

    expect(window.scrollTo).toHaveBeenLastCalledWith(0, 280);
  });
});
