import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import LogPlantaWizard from './LogPlantaWizard';
import { savePlantLogs } from '../../services/plants';

let mockActivePlants = {};

jest.mock('../../hooks/useIsDesktop', () => ({ useIsDesktop: () => true }));
jest.mock('../../services/plants', () => ({
  savePlantLogs: jest.fn(),
}));

jest.mock('../../hooks/useUserDataSlices', () => ({
  useUserDataSlices: () => ({
    plants: {
      active: mockActivePlants,
      // El orden de fotos no debe afectar al log.
      ambientes: { a1: { number: '1', photoOrder: [4, 3, 2, 1] } },
    },
  }),
}));

const renderWizard = () => render(
  <MemoryRouter initialEntries={['/plantas/log?plantId=p1']}>
    <LogPlantaWizard />
  </MemoryRouter>
);

const fillMeasurement = (digit) => {
  fireEvent.click(screen.getByRole('button', { name: digit }));
  fireEvent.click(screen.getByRole('button', { name: 'Siguiente →' }));
};

describe('LogPlantaWizard — Cargar otro', () => {
  beforeEach(() => {
    // Orden de creación desordenado: el log debe avanzar 1 → 2 → 3 → 4.
    mockActivePlants = {
      p2: { name: 'Planta 2', ambienteId: 'a1', etapa: 'Vegetativo' },
      p1: { name: 'Planta 1', ambienteId: 'a1', etapa: 'Vegetativo' },
      p4: { name: 'Planta 4', ambienteId: 'a1', etapa: 'Vegetativo' },
      p3: { name: 'Planta 3', ambienteId: 'a1', etapa: 'Vegetativo' },
    };
    // Simula lo que hace el guardado real: la planta pasa a tener el log del
    // día, se recalcula "completas" y la selección se limpia.
    savePlantLogs.mockImplementation(async (entries) => {
      entries.forEach(({ plantId, data }) => {
        const plant = mockActivePlants[plantId];
        if (!plant) return;
        plant.logs = {
          ...(plant.logs || {}),
          [`log-${plantId}`]: { ...data },
        };
      });
    });
  });

  it('deja seleccionada la siguiente planta en orden numérico ascendente', async () => {
    renderWizard();

    // Planta 1 viene preseleccionada desde el detalle de la planta.
    expect(screen.getByRole('checkbox', { name: 'Planta 1' })).toHaveAttribute('aria-checked', 'true');
    fireEvent.click(screen.getByRole('button', { name: 'Siguiente →' }));

    fillMeasurement('7'); // pH
    fireEvent.click(screen.getByRole('button', { name: 'Siguiente →' })); // pH regulado
    fillMeasurement('1'); // EC
    fillMeasurement('1'); // Temp. agua

    fireEvent.click(screen.getByRole('button', { name: 'Guardar log' }));
    await waitFor(() => expect(savePlantLogs).toHaveBeenCalledTimes(1));
    expect(savePlantLogs).toHaveBeenCalledWith([
      expect.objectContaining({
        plantId: 'p1',
        data: expect.objectContaining({ ec: 1, ppm: 500 }),
      }),
    ]);
    // Deja correr el guardado y el efecto que saca la planta completada de la
    // selección, que es justo el caso que antes rompía "Cargar otro".
    await act(async () => { await Promise.resolve(); });

    fireEvent.click(await screen.findByRole('button', { name: 'Cargar otro' }));

    // Al volver al paso 1, continúa con la siguiente en orden numérico (2),
    // aunque el ambiente tenga configurado otro orden para las fotos.
    expect(screen.getByRole('checkbox', { name: 'Planta 1' })).toHaveAttribute('aria-checked', 'false');
    expect(screen.getByRole('checkbox', { name: 'Planta 2' })).toHaveAttribute('aria-checked', 'true');
  });
});
