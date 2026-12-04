import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import NewPhoto from './NewPhoto';
import { enqueuePhotoUpload } from '../../services/photoUploadQueue';
import { compressPhoto, blobToDataUrl } from '../../utils';
import { __mockActivePlants as mockActivePlants } from '../../hooks/useUserDataSlices';

jest.mock('../../hooks/useIsDesktop', () => ({ useIsDesktop: () => true }));
jest.mock('../../services/photoUploadQueue', () => ({
  enqueuePhotoUpload: jest.fn(),
  usePhotoUploadQueue: (selector) => selector({ batches: [] }),
  retryFailedUploads: jest.fn(),
  dismissFailedUploads: jest.fn(),
}));
jest.mock('../../utils', () => {
  const actual = jest.requireActual('../../utils');
  return {
    ...actual,
    compressPhoto: jest.fn(async () => ({ full: { size: 10 }, thumb: { size: 2 } })),
    blobToDataUrl: jest.fn(async () => 'data:image/jpeg;base64,preview'),
  };
});
jest.mock('../../hooks/useUserDataSlices', () => {
  const active = {
    p1: { name: 'Planta 1', ambienteId: 'a1', etapa: 'Germinacion', potVolume: 3 },
    p2: { name: 'Planta 2', ambienteId: 'a1', etapa: 'Germinacion', potVolume: 3 },
    p3: { name: 'Planta 3', ambienteId: 'a1', etapa: 'Germinacion', potVolume: 3 },
    p4: { name: 'Planta 4', ambienteId: 'a1', etapa: 'Germinacion', potVolume: 3 },
  };
  const ambientes = {
    a1: { number: '4', rdwc: true, photoOrder: [3, 4, 2, 1] },
  };
  return {
    __mockActivePlants: active,
    useUserDataSlices: () => ({ plants: { active, ambientes } }),
  };
});

const resetMockPlants = () => {
  Object.entries({ p1: 'Planta 1', p2: 'Planta 2', p3: 'Planta 3', p4: 'Planta 4' })
    .forEach(([id, name]) => { mockActivePlants[id].name = name; });
  Object.values(mockActivePlants).forEach((plant) => {
    delete plant.images;
  });
};

const renderWizard = (plantId = 'p4') => render(
  <MemoryRouter initialEntries={[`/plantas/foto?plantId=${plantId}`]}>
    <NewPhoto />
  </MemoryRouter>
);

const uploadFirstShot = async (container) => {
  fireEvent.click(screen.getByRole('button', { name: 'Siguiente →' }));

  const file = new File(['foto'], 'foto.jpg', { type: 'image/jpeg' });
  // eslint-disable-next-line testing-library/no-container, testing-library/no-node-access
  const galleryInput = container.querySelector('input[type="file"][accept*=".heic"]');
  fireEvent.change(galleryInput, { target: { files: [file] } });

  await waitFor(() => expect(compressPhoto).toHaveBeenCalledWith(file, 'raices'));
  expect(await screen.findByRole('button', { name: 'Quitar foto' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Siguiente →' }));
};

describe('NewPhoto — orden de fotos del ambiente', () => {
  beforeEach(() => {
    enqueuePhotoUpload.mockClear();
    compressPhoto.mockClear();
    blobToDataUrl.mockClear();
    compressPhoto.mockResolvedValue({ full: { size: 10 }, thumb: { size: 2 } });
    blobToDataUrl.mockResolvedValue('data:image/jpeg;base64,preview');
    resetMockPlants();
  });

  it('muestra todas las plantas aunque una de otra tanda comparta el número final', () => {
    // La planta 4 del mock pasa a llamarse "Otra 2": comparte el número con la
    // planta 2 y deja libre el lugar 4. El wizard debe mostrarla igual y usar el
    // hueco para que no desaparezca.
    mockActivePlants.p4.name = 'Otra 2';

    renderWizard('p4');

    expect(
      screen.getAllByRole('checkbox').map((card) => card.getAttribute('aria-label'))
    ).toEqual(['Planta 3', 'Otra 2', 'Planta 2', 'Planta 1']);
    expect(screen.queryByText('Sin planta')).not.toBeInTheDocument();
  });

  it('sin fotos de hoy arranca por la primera del orden, aunque se entre desde otra planta', () => {
    renderWizard('p4');

    // El paso 1 respeta el orden configurado 3-4-2-1.
    expect(
      screen.getAllByRole('checkbox').map((card) => card.getAttribute('aria-label'))
    ).toEqual(['Planta 3', 'Planta 4', 'Planta 2', 'Planta 1']);

    // Se entró desde la 4, pero el loop del ambiente todavía no arrancó.
    expect(screen.getByRole('checkbox', { name: 'Planta 3' })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('checkbox', { name: 'Planta 4' })).toHaveAttribute('aria-checked', 'false');
  });

  it('si el ambiente ya tiene fotos de hoy, respeta la planta de origen', () => {
    mockActivePlants.p3.images = {
      img1: {
        url: 'https://example.com/foto.jpg',
        shotType: 'Lejano',
        timestamp: Date.now(),
      },
    };

    renderWizard('p2');

    expect(screen.getByRole('checkbox', { name: 'Planta 2' })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('checkbox', { name: 'Planta 3' })).toHaveAttribute('aria-checked', 'false');
  });

  it('al terminar una planta, vuelve al paso 1 con la siguiente del orden marcada', async () => {
    const { container } = renderWizard('p4');

    await uploadFirstShot(container);

    fireEvent.click(screen.getByRole('button', { name: 'Subir 1 foto' }));
    await waitFor(() => expect(enqueuePhotoUpload).toHaveBeenCalledTimes(1));

    // Vuelve al paso 1 siguiendo el orden 3-4-2-1 del ambiente.
    expect(screen.getByRole('checkbox', { name: 'Planta 3' })).toHaveAttribute('aria-checked', 'false');
    expect(screen.getByRole('checkbox', { name: 'Planta 4' })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('button', { name: 'Siguiente →' })).not.toBeDisabled();
  });
});
