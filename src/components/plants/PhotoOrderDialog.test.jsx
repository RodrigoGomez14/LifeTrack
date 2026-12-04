import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ThemeProvider, createTheme } from '@mui/material/styles';
import PhotoOrderDialog from './PhotoOrderDialog';

const plants = [
  { id: 'p1', name: 'Planta 1', etapa: 'Vegetativo', potVolume: 3 },
  { id: 'p2', name: 'Planta 2', etapa: 'Vegetativo', potVolume: 3 },
  { id: 'p3', name: 'Planta 3', etapa: 'Vegetativo', potVolume: 3 },
  { id: 'p4', name: 'Planta 4', etapa: 'Vegetativo', potVolume: 3 },
];

const setup = ({ number = '3', photoOrder, list = plants } = {}) => {
  const onSave = jest.fn();
  const onClose = jest.fn();
  const ambiente = { id: 'a1', number, rdwc: true, photoOrder };
  render(
    <ThemeProvider theme={createTheme()}>
      <PhotoOrderDialog
        open
        ambiente={ambiente}
        plants={list}
        onClose={onClose}
        onSave={onSave}
      />
    </ThemeProvider>
  );
  return { ambiente, onSave, onClose };
};

const orderNumbers = () => screen.getAllByText(/^[1-4]$/).map((node) => node.textContent);

describe('PhotoOrderDialog', () => {
  it('parte del orden por defecto del ambiente y guarda los cambios', async () => {
    const { ambiente, onSave, onClose } = setup({ number: '4' });

    // Ambiente 4: el orden por defecto es 3-4-2-1.
    expect(orderNumbers()).toEqual(['3', '4', '2', '1']);

    fireEvent.click(screen.getByRole('button', { name: 'Subir número 1' }));
    fireEvent.click(screen.getByRole('button', { name: 'Subir número 1' }));
    fireEvent.click(screen.getByRole('button', { name: 'Subir número 1' }));

    fireEvent.click(screen.getByRole('button', { name: 'Guardar orden' }));

    await waitFor(() => {
      expect(onSave).toHaveBeenCalledWith(ambiente, [1, 3, 4, 2]);
    });
    expect(onClose).toHaveBeenCalled();
  });

  it('muestra siempre los 4 números del sistema de 3 L', () => {
    setup({ number: '3', list: plants.slice(0, 3) });

    expect(orderNumbers()).toEqual(['4', '3', '2', '1']);
  });

  it('desactiva solo el número que falta, aunque no sea el último', () => {
    const missing3 = [plants[0], plants[1], plants[3]]; // 1, 2, 4
    setup({ number: '3', list: missing3 });

    expect(orderNumbers()).toEqual(['4', '3', '2', '1']);
  });

  it('respeta un orden guardado con números', () => {
    setup({ number: '3', photoOrder: [1, 2, 3, 4] });

    expect(orderNumbers()).toEqual(['1', '2', '3', '4']);
  });

  it('avisa cuando dos plantas comparten el número final', () => {
    setup({
      number: '4',
      list: [
        plants[0],
        plants[1],
        plants[2],
        { id: 'p9', name: 'Otra 2', etapa: 'Vegetativo', potVolume: 3 },
      ],
    });

    expect(screen.getByText(/terminan en 2/)).toBeInTheDocument();
  });
});
