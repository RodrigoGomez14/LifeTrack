import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import PlantEvolutionChart from './PlantEvolutionChart';

jest.mock('react-apexcharts', () => {
  const ReactModule = require('react');
  const chartApi = {
    resetSeries: jest.fn(),
    updateSeries: jest.fn(),
    updateOptions: jest.fn(),
    w: { globals: { zoomed: false, minX: 1, maxX: 5, gridWidth: 600, gridHeight: 300 } },
  };
  const MockChart = ReactModule.forwardRef(function MockChartRender(props, ref) {
    MockChart.options = props.options;
    ReactModule.useImperativeHandle(ref, () => ({ chart: chartApi }));
    return ReactModule.createElement('div', { 'data-testid': 'apex-chart' });
  });
  MockChart.chartApi = chartApi;
  return MockChart;
});

const ChartMock = require('react-apexcharts');

const plant = {
  id: 'p1',
  birthDate: '01/01/2026',
  inicioVegetativo: '01/01/2026',
  irrigations: {
    i1: { date: '02/01/2026', ph: 6.2, ec: 1.2, waterTemp: 22 },
    i2: { date: '10/01/2026', ph: 6.4, ec: 1.3, waterTemp: 23 },
  },
  logs: {},
};

const stageRanges = [
  {
    stage: 'Vegetativo',
    start: Date.UTC(2026, 0, 1, 12),
    end: Date.UTC(2026, 1, 1, 12),
    color: '#4CAF50',
  },
];

const zoomChart = (minX = 2, maxX = 4) => {
  act(() => {
    ChartMock.options.chart.events.zoomed({
      w: { globals: { zoomed: true, minX, maxX } },
    });
  });
};

beforeEach(() => {
  ChartMock.chartApi.resetSeries.mockClear();
  ChartMock.chartApi.updateSeries.mockClear();
  ChartMock.chartApi.updateOptions.mockClear();
});

describe('atajo R — restablecer zoom del gráfico', () => {
  it('restablece el zoom cuando el gráfico está ampliado', () => {
    render(<PlantEvolutionChart plant={plant} stageRanges={stageRanges} timeline={[]} />);
    zoomChart();

    fireEvent.keyDown(window, { key: 'r' });

    expect(ChartMock.chartApi.resetSeries).toHaveBeenCalledWith(true, true);
  });

  it('no hace nada si el gráfico no tiene zoom aplicado', () => {
    render(<PlantEvolutionChart plant={plant} stageRanges={stageRanges} timeline={[]} />);

    fireEvent.keyDown(window, { key: 'r' });

    expect(ChartMock.chartApi.resetSeries).not.toHaveBeenCalled();
  });

  it('no interfiere mientras se escribe en un campo', () => {
    render(
      <>
        <input data-testid="campo" />
        <PlantEvolutionChart plant={plant} stageRanges={stageRanges} timeline={[]} />
      </>
    );
    zoomChart();

    fireEvent.keyDown(screen.getByTestId('campo'), { key: 'r' });

    expect(ChartMock.chartApi.resetSeries).not.toHaveBeenCalled();
  });
});
