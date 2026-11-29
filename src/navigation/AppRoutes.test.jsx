import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import AppRoutes from './AppRoutes';

jest.mock('../components/layout/Layout', () => {
  const React = require('react');
  return {
    __esModule: true,
    default: ({ children }) => React.createElement('div', { 'data-testid': 'layout' }, children),
  };
});

jest.mock('./routes', () => {
  const React = require('react');
  const { useNavigate } = require('react-router-dom');
  const { useRouteSkipEnter } = require('../design-system/AnimatedCard');
  const { BACK_NAVIGATION_STATE_KEY } = require('./backNavigation');

  const SkipValue = () => React.createElement(
    'span',
    { 'data-testid': 'skip' },
    String(useRouteSkipEnter()),
  );

  const Home = () => {
    const navigate = useNavigate();
    const [count, setCount] = React.useState(0);
    return React.createElement(
      'div',
      null,
      React.createElement(SkipValue),
      React.createElement('span', null, `Home page ${count}`),
      React.createElement('button', { onClick: () => setCount((c) => c + 1) }, 'increment'),
      React.createElement('button', { onClick: () => navigate('/wizard') }, 'open wizard'),
      React.createElement('button', { onClick: () => navigate('/detail') }, 'open detail'),
      React.createElement(
        'button',
        { onClick: () => navigate('/?mes=2', { replace: true }) },
        'replace query',
      ),
    );
  };

  const Detail = () => {
    const navigate = useNavigate();
    return React.createElement(
      'div',
      null,
      React.createElement(SkipValue),
      React.createElement('button', { onClick: () => navigate(-1) }, 'back to home'),
      React.createElement(
        'button',
        {
          onClick: () => navigate('/', {
            state: { [BACK_NAVIGATION_STATE_KEY]: true },
          }),
        },
        'internal back',
      ),
    );
  };

  const Wizard = () => {
    const navigate = useNavigate();
    return React.createElement(
      'div',
      { 'data-testid': 'wizard' },
      'Wizard',
      React.createElement('button', { onClick: () => navigate(-1) }, 'close wizard'),
    );
  };

  const ROUTES = [
    { id: 'home', path: '/', title: 'Home', element: Home },
    { id: 'detail', path: '/detail', title: 'Detail', element: Detail },
    { id: 'wizard', path: '/wizard', title: 'Wizard', wizard: true, element: Wizard },
  ];

  return { ROUTES, ALL_ROUTES: ROUTES };
});

const renderAt = (path) => render(
  <MemoryRouter initialEntries={[path]}>
    <AppRoutes />
  </MemoryRouter>,
);

describe('AppRoutes — wizards como overlay', () => {
  it('mantiene la página de origen montada (con su estado) detrás del wizard', () => {
    renderAt('/');

    fireEvent.click(screen.getByText('increment'));
    expect(screen.getByText('Home page 1')).toBeInTheDocument();

    fireEvent.click(screen.getByText('open wizard'));
    expect(screen.getByTestId('wizard')).toBeInTheDocument();
    // El fondo sigue siendo la página de origen, no un layout vacío.
    expect(screen.getByText('Home page 1')).toBeInTheDocument();

    fireEvent.click(screen.getByText('close wizard'));
    expect(screen.queryByTestId('wizard')).not.toBeInTheDocument();
    // Al volver no se remonta: el estado local se conserva.
    expect(screen.getByText('Home page 1')).toBeInTheDocument();
  });

  it('bloquea el scroll del body mientras el overlay está abierto', () => {
    renderAt('/');
    expect(document.body.style.overflow).toBe('');

    fireEvent.click(screen.getByText('open wizard'));
    expect(document.body.style.overflow).toBe('hidden');

    fireEvent.click(screen.getByText('close wizard'));
    expect(document.body.style.overflow).toBe('');
  });

  it('en deep link (sin página previa) renderiza el wizard envuelto en Layout', () => {
    renderAt('/wizard');

    expect(screen.getByTestId('wizard')).toBeInTheDocument();
    expect(screen.getByTestId('layout')).toBeInTheDocument();
  });
});

describe('AppRoutes — animaciones de entrada al volver', () => {
  it('no saltea la animación en la primera pantalla ni al navegar hacia adelante', () => {
    renderAt('/');

    expect(screen.getByTestId('skip')).toHaveTextContent('false');

    fireEvent.click(screen.getByText('open detail'));
    expect(screen.getByTestId('skip')).toHaveTextContent('false');
  });

  it('saltea la animación al volver con el historial (POP)', () => {
    renderAt('/');

    fireEvent.click(screen.getByText('open detail'));
    fireEvent.click(screen.getByText('back to home'));

    expect(screen.getByTestId('skip')).toHaveTextContent('true');
  });

  it('saltea la animación en un "atrás" interno que navega con el flag', () => {
    renderAt('/');

    fireEvent.click(screen.getByText('open detail'));
    fireEvent.click(screen.getByText('internal back'));

    expect(screen.getByTestId('skip')).toHaveTextContent('true');
  });

  it('saltea la animación de las entradas nuevas tras un REPLACE (mes/filtro)', () => {
    renderAt('/');

    expect(screen.getByTestId('skip')).toHaveTextContent('false');

    fireEvent.click(screen.getByText('replace query'));

    expect(screen.getByTestId('skip')).toHaveTextContent('true');
  });
});
