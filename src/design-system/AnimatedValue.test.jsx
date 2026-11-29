import React from 'react';
import { render, screen } from '@testing-library/react';
import { AnimatedValue } from './AnimatedValue';
import { RouteSkipEnterProvider } from './AnimatedCard';

describe('AnimatedValue', () => {
  it('renderiza el valor recibido', () => {
    render(<AnimatedValue value="$ 1.000" />);
    expect(screen.getAllByText('$ 1.000').length).toBeGreaterThan(0);
  });

  it('al cambiar el valor muestra el nuevo', () => {
    const { rerender } = render(<AnimatedValue value="$ 1.000" />);
    rerender(<AnimatedValue value="$ 2.500" />);
    expect(screen.getAllByText('$ 2.500').length).toBeGreaterThan(0);
  });

  it('acepta números y nulos sin romper', () => {
    const { rerender } = render(<AnimatedValue value={0} />);
    expect(screen.getAllByText('0').length).toBeGreaterThan(0);
    rerender(<AnimatedValue value={null} />);
    expect(screen.queryByText('null')).not.toBeInTheDocument();
  });

  it('cambia el texto de inmediato en una actualización de la misma pantalla', () => {
    const { rerender } = render(
      <RouteSkipEnterProvider value>
        <AnimatedValue value="$ 1.000" />
      </RouteSkipEnterProvider>
    );

    expect(screen.getAllByText('$ 1.000')).toHaveLength(1);

    rerender(
      <RouteSkipEnterProvider value>
        <AnimatedValue value="$ 2.500" />
      </RouteSkipEnterProvider>
    );

    expect(screen.queryByText('$ 1.000')).not.toBeInTheDocument();
    expect(screen.getAllByText('$ 2.500')).toHaveLength(1);
  });
});
