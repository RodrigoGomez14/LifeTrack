import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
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
      },
      ambientes: {
        a1: { number: 1 },
        a2: { number: 2 },
      },
      history: {
        h1: {
          name: 'Archivada 1',
          etapa: 'Curado',
          profilePhotoUrl: 'https://example.com/archivada-1.jpg',
        },
      },
    },
  }),
}));

// Simula el ítem del Drawer que el atajo Tab deja enfocado al navegar.
const DrawerItem = () => {
  const ref = React.useRef(null);
  React.useLayoutEffect(() => {
    ref.current?.focus();
  }, []);
  return <a ref={ref} href="#drawer" data-drawer-module="plants">Plantas</a>;
};

const renderGarden = ({ state, withDrawer = false } = {}) => render(
  <MemoryRouter initialEntries={[{ pathname: '/plantas', state }]}>
    {withDrawer && <DrawerItem />}
    <Jardin />
  </MemoryRouter>
);

const PLANT_NAMES = { p1: 'Planta 1', p2: 'Planta 2', p3: 'Planta 3' };

const plant = (id) => screen.getByRole('button', {
  name: new RegExp(`^${PLANT_NAMES[id]},`),
});

const mockRects = (ids) => {
  ids.forEach((id, index) => {
    const left = (index % 2) * 100;
    const top = Math.floor(index / 2) * 100;
    plant(id).getBoundingClientRect = () => ({
      left,
      top,
      width: 90,
      height: 90,
      right: left + 90,
      bottom: top + 90,
    });
  });
};

describe('Jardin — foco con teclado', () => {
  it('toma el foco del Drawer y preselecciona la primera planta', async () => {
    renderGarden({ withDrawer: true });

    await waitFor(() => expect(plant('p1')).toHaveFocus());
  });

  it('al volver del detalle preselecciona la planta de origen', async () => {
    renderGarden({ state: { focusPlantId: 'p2' } });

    await waitFor(() => expect(plant('p2')).toHaveFocus());
  });

  it('mueve el foco con las flechas entre plantas', async () => {
    renderGarden({ withDrawer: true });
    await waitFor(() => expect(plant('p1')).toHaveFocus());

    mockRects(['p1', 'p2', 'p3']);

    fireEvent.keyDown(plant('p1'), { key: 'ArrowRight' });
    await waitFor(() => expect(plant('p2')).toHaveFocus());

    fireEvent.keyDown(plant('p2'), { key: 'ArrowDown' });
    await waitFor(() => expect(plant('p3')).toHaveFocus());
  });

  it('no monta las fotos del archivo hasta abrir esa pestaña', async () => {
    renderGarden();

    expect(screen.queryByRole('button', { name: /^Archivada 1,/ })).not.toBeInTheDocument();
    expect(document.querySelector('img[src="https://example.com/archivada-1.jpg"]')).toBeNull();

    fireEvent.click(screen.getByRole('tab', { name: /Archivo/ }));

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /^Archivada 1,/ })).toBeInTheDocument();
    });
    expect(document.querySelector('img[src="https://example.com/archivada-1.jpg"]')).toBeInTheDocument();
  });
});
