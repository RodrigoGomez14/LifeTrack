import React from 'react';
import { render } from '@testing-library/react';
import HomeChartsSection from './HomeCharts';

jest.mock('react-apexcharts', () => {
  const ReactModule = require('react');
  return ReactModule.forwardRef(function MockChart(_props, ref) {
    return ReactModule.createElement('div', { ref, 'data-testid': 'apex-chart' });
  });
});

const data = {
  flowMonths: [
    { label: 'Jun 26', income: 1000, expense: 800, balance: 200 },
    { label: 'Jul 26', income: 1200, expense: 900, balance: 300 },
    { label: 'Ago 26', income: 1100, expense: 1300, balance: -200 },
  ],
  categoryComparison: [
    { name: 'Auto', current: 200, average: 150 },
    { name: 'Comida', current: 100, average: 120 },
  ],
  savingsEvolution: { labels: ['Jun 26', 'Jul 26'], usd: [100, 120] },
  savingsArsTrace: {
    entries: [
      { label: 'Saldo previo', balance: 1000, amount: null, isOpening: true },
      { label: '01/11 · Sueldo', balance: 2000, amount: 1000 },
      { label: '02/11 · Súper', balance: 1500, amount: -500 },
    ],
    total: 2,
    truncated: false,
  },
  futureCommitments: [
    { label: 'Nov 26', paid: 50, pending: 100 },
    { label: 'Dic 26', paid: 0, pending: 200 },
  ],
  fundsFlow: [
    { label: 'Oct 26', deposits: 100, withdrawals: 20 },
    { label: 'Nov 26', deposits: 50, withdrawals: 0 },
  ],
  hasFunds: true,
};

test('renderiza el bloque de análisis sin romper', () => {
  const { getAllByTestId } = render(<HomeChartsSection data={data} />);
  // Gráficos: flujo, categorías, ahorro USD, cuotas futuras, fondos y traza ARS.
  expect(getAllByTestId('apex-chart').length).toBe(6);
});
