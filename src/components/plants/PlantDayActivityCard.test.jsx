import React from 'react';
import { render, screen } from '@testing-library/react';
import { ThemeProvider, createTheme } from '@mui/material/styles';
import PlantDayActivityCard from './PlantDayActivityCard';

const theme = createTheme({ palette: { mode: 'dark' } });

const renderActivities = (activities) => render(
  <ThemeProvider theme={theme}>
    <PlantDayActivityCard activities={activities} variant="timeline" />
  </ThemeProvider>
);

describe('PlantDayActivityCard — jerarquía de acciones', () => {
  it('muestra el tipo de poda como badge y la nota como texto secundario', () => {
    renderActivities([{
      type: 'pruning',
      label: 'Poda',
      color: '#4CAF50',
      data: { type: 'Bajos', notes: 'Quita de ramas y brotes inferiores' },
    }]);

    expect(screen.getByText('Poda')).toBeInTheDocument();
    expect(screen.getByText('Bajos')).toBeInTheDocument();
    expect(screen.getByText('Quita de ramas y brotes inferiores')).toBeInTheDocument();
  });

  it('muestra el aditivo como fila principal con su dosis', () => {
    renderActivities([{
      type: 'additive',
      label: 'Aditivo foliar',
      color: '#7CB342',
      data: { aditives: [{ id: 'k9', name: 'K9', mlPerL: 0.5 }] },
    }]);

    expect(screen.getByText('Aditivo foliar')).toBeInTheDocument();
    expect(screen.getByText('Foliar')).toBeInTheDocument();
    expect(screen.getByText('K9')).toBeInTheDocument();
    expect(screen.getByText('0,5 ml/L')).toBeInTheDocument();
  });

  it('mantiene el esquema de riego con badge y filas de nutrientes', () => {
    renderActivities([{
      type: 'irrigation',
      label: 'Riego',
      color: '#2196F3',
      data: {
        type: 'solution',
        solutionAction: 'cambio de solucion',
        nutrients: [{ name: 'Killerbac', quantity: 3, appliedDose: 1 }],
      },
    }]);

    expect(screen.getByText('Riego')).toBeInTheDocument();
    expect(screen.getByText('Cambio de solución')).toBeInTheDocument();
    expect(screen.getByText('Killerbac')).toBeInTheDocument();
    expect(screen.getByText('3 ml')).toBeInTheDocument();
    expect(screen.getByText('1 ml/L')).toBeInTheDocument();
  });

  it('describe el cambio de etapa como inicio de la nueva etapa', () => {
    renderActivities([{
      type: 'stageChange',
      label: 'Cambio de etapa',
      color: '#e53935',
      data: { stage: 'Floracion' },
    }]);

    expect(screen.getByText('Cambio de etapa')).toBeInTheDocument();
    expect(screen.getByText('Inicio de Floracion')).toBeInTheDocument();
  });
});
