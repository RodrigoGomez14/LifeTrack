import React from 'react';
import { render, screen } from '@testing-library/react';
import { AnimatedGroup, AnimatedItem, SkipEnterProvider } from './AnimatedCard';

const Sample = ({ items = ['item'] }) => (
  <AnimatedGroup>
    {items.map((item) => (
      <AnimatedItem key={item} data-testid={`item-${item}`}>
        {item}
      </AnimatedItem>
    ))}
  </AnimatedGroup>
);

describe('SkipEnterProvider', () => {
  it('neutraliza la entrada de los AnimatedItem cuando está activo', () => {
    render(
      <SkipEnterProvider>
        <Sample />
      </SkipEnterProvider>
    );

    expect(screen.getByTestId('item-item')).toHaveStyle({ opacity: '1' });
  });

  it('deja animar la entrada cuando value es false', () => {
    render(
      <SkipEnterProvider value={false}>
        <Sample />
      </SkipEnterProvider>
    );

    expect(screen.getByTestId('item-item')).toHaveStyle({ opacity: '0' });
  });

  it('monta visibles los hijos nuevos cuando el provider pasa a activo', () => {
    const { rerender } = render(
      <SkipEnterProvider value={false}>
        <Sample items={['viejo']} />
      </SkipEnterProvider>
    );

    rerender(
      <SkipEnterProvider value={true}>
        <Sample items={['nuevo']} />
      </SkipEnterProvider>
    );

    expect(screen.getByTestId('item-nuevo')).toHaveStyle({ opacity: '1' });
  });
});
