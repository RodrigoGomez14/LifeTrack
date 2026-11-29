import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

import Jardin from './Jardin';

jest.mock('../../components/layout/Layout', () => ({
  __esModule: true,
  default: ({ children }) => <div>{children}</div>,
}));

jest.mock('../../navigation/SliceGate', () => ({
  __esModule: true,
  default: ({ children }) => children,
}));

jest.mock('../../hooks/useUserDataSlices', () => ({
  useUserDataSlices: () => ({
    plants: {
      active: {
        p1: { name: 'Planta 1', etapa: 'Vegetativo', ambienteId: 'a1' },
        p2: { name: 'Planta 2', etapa: 'Vegetativo', ambienteId: 'a1' },
        p3: { name: 'Planta 3', etapa: 'Vegetativo', ambienteId: 'a2' },
        p4: { name: 'Planta 4', etapa: 'Vegetativo', ambienteId: null },
      },
      ambientes: {
        a1: { number: 1 },
        a2: { number: 2 },
      },
    },
  }),
}));

const renderGarden = () => render(
  <MemoryRouter initialEntries={['/plantas']}>
    <Jardin />
  </MemoryRouter>
);

const freeSlots = (container) => container.querySelectorAll('[data-free-plant-slot]');

describe('Jardin — lugares libres por ambiente', () => {
  it('completa cada ambiente hasta 4 plantas y no agrega slots a "Sin ambiente"', () => {
    const { container } = renderGarden();

    // a1 tiene 2 plantas (2 slots libres), a2 tiene 1 (3 slots libres).
    expect(freeSlots(container)).toHaveLength(5);
  });

  it('muestra el buscador solo en el tab Archivo', () => {
    renderGarden();

    expect(screen.queryByPlaceholderText('Buscar en el archivo...')).toBeNull();

    fireEvent.click(screen.getByRole('tab', { name: 'Archivo' }));

    expect(screen.getByPlaceholderText('Buscar en el archivo...')).toBeInTheDocument();
  });

  it('los tabs no muestran conteos', () => {
    renderGarden();

    const tabs = screen.getAllByRole('tab');
    expect(tabs.map((tab) => tab.getAttribute('aria-label'))).toEqual([
      'Activas',
      'Cosechadas',
      'Archivo',
    ]);
    tabs.forEach((tab) => expect(tab.textContent).not.toMatch(/\d/));
  });
});
