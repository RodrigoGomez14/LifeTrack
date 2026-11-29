import React from 'react';
import { render, fireEvent, screen } from '@testing-library/react';
import { ThemeProvider, createTheme } from '@mui/material/styles';
import { PlantTile, PlantRow, FoliarReminderBanner, DryingLifeBar } from './PlantShared';

const theme = createTheme({ palette: { mode: 'dark' } });

const plant = {
  id: 'p1',
  name: 'Blue Dream',
  etapa: 'Vegetativo',
  birthDate: '01/10/2026',
  inicioVegetativo: '05/10/2026',
  genetic: 'Sativa',
  quantity: 2,
};

const renderWithTheme = (ui) =>
  render(<ThemeProvider theme={theme}>{ui}</ThemeProvider>);

describe('PlantTile / PlantRow (mobile)', () => {
  it('muestra nombre, etapa y días centrados en el tile', () => {
    renderWithTheme(<PlantTile plant={plant} onClick={() => {}} />);
    expect(screen.getByText('Blue Dream')).toBeInTheDocument();
    expect(screen.getByText('Vegetativo')).toBeInTheDocument();
    expect(screen.getByText(/D \d+/)).toBeInTheDocument();
  });

  it('el tile es un control accesible y dispara onClick', () => {
    const onClick = jest.fn();
    renderWithTheme(<PlantTile plant={plant} onClick={onClick} />);
    const button = screen.getByRole('button', { name: /Blue Dream/i });
    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('PlantRow muestra la etapa y actúa como botón', () => {
    const onClick = jest.fn();
    renderWithTheme(<PlantRow plant={plant} onClick={onClick} />);
    expect(screen.getByText('Vegetativo')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Blue Dream/i }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('muestra un icono de warning cuando hay un foliar pendiente', () => {
    renderWithTheme(<PlantTile plant={plant} foliarPending onClick={() => {}} />);
    expect(screen.getByRole('img', { name: 'Aplicar aditivo foliar' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /aplicar aditivo foliar/i })).toBeInTheDocument();
  });

  it('el banner de foliar muestra el recordatorio con formato de alerta', () => {
    renderWithTheme(<FoliarReminderBanner label="Aplicar K9 foliar" />);
    expect(screen.getByRole('status')).toHaveTextContent('Aplicar K9 foliar');
  });

  it('el banner de foliar navega cuando recibe onClick', () => {
    const onClick = jest.fn();
    renderWithTheme(<FoliarReminderBanner label="Aplicar K9 foliar" onClick={onClick} />);
    fireEvent.click(screen.getByRole('button', { name: /Aplicar K9 foliar/i }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('el banner pasa a check cuando el foliar ya se aplicó', () => {
    renderWithTheme(<FoliarReminderBanner label="K9 aplicado" status="done" />);
    expect(screen.getByRole('status')).toHaveTextContent('K9 aplicado');
    expect(screen.getByTestId('CheckCircleIcon')).toBeInTheDocument();
  });
});

describe('DryingLifeBar', () => {
  const dryingPlant = {
    etapa: 'Secado',
    inicioSecado: '10/11/2026',
    pesoHumedo: 100,
    pesajes: {
      '2026-11-11': { date: '11/11/2026', pesoHumedo: 100 },
      '2026-11-14': { date: '14/11/2026', pesoHumedo: 70 },
      '2026-11-18': { date: '18/11/2026', pesoHumedo: 40 },
    },
  };

  it('muestra los extremos húmedo/seco estimado y el avance diario', () => {
    renderWithTheme(<DryingLifeBar plant={dryingPlant} />);
    expect(screen.getByText('100 g')).toBeInTheDocument();
    expect(screen.getByText('22 g')).toBeInTheDocument();
    expect(screen.getByText('23%')).toBeInTheDocument();
    expect(screen.getByText('PESO HÚMEDO')).toBeInTheDocument();
    expect(screen.getByText('PESO SECO')).toBeInTheDocument();
    expect(screen.getByText('estimado')).toBeInTheDocument();
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '23');
  });

  it('al cargar el peso seco real muestra el cierre y completa la barra', () => {
    renderWithTheme(<DryingLifeBar plant={{ ...dryingPlant, pesoSeco: 21 }} />);
    expect(screen.getByText('21 g')).toBeInTheDocument();
    expect(screen.getByText('real · est. 22 g')).toBeInTheDocument();
    expect(screen.getByText('0%')).toBeInTheDocument();
  });

  it('refleja el avance del día seleccionado', () => {
    renderWithTheme(
      <DryingLifeBar plant={dryingPlant} selectedDay={new Date(2026, 10, 14, 12)} />
    );
    expect(screen.getByText('62%')).toBeInTheDocument();
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '62');
  });

  it('muestra la medición del día en el centro', () => {
    renderWithTheme(
      <DryingLifeBar plant={dryingPlant} selectedDay={new Date(2026, 10, 14, 12)} />
    );
    expect(screen.getByText('70 g')).toBeInTheDocument();
  });

  it('no repite la medición en el primer día ni en el cierre seco', () => {
    const { rerender } = renderWithTheme(
      <DryingLifeBar plant={dryingPlant} selectedDay={new Date(2026, 10, 10, 12)} />
    );
    expect(screen.getAllByText('100 g')).toHaveLength(1);
    expect(screen.getByText('100%')).toBeInTheDocument();

    rerender(
      <ThemeProvider theme={theme}>
        <DryingLifeBar
          plant={{ ...dryingPlant, pesoSeco: 21, pesoSecoFecha: '20/11/2026' }}
          selectedDay={new Date(2026, 10, 20, 12)}
        />
      </ThemeProvider>
    );
    expect(screen.getAllByText('21 g')).toHaveLength(1);
    expect(screen.getByText('0%')).toBeInTheDocument();
  });
});
