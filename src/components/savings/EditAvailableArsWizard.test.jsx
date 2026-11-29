import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import EditAvailableArsWizard from './EditAvailableArsWizard';
import { updateSavingsWithHistory } from '../../services/savings';

jest.mock('../../hooks/useIsDesktop', () => ({ useIsDesktop: () => true }));
jest.mock('../../hooks/useUserDataSlices', () => ({
  useUserDataSlices: () => ({ savings: { amountARS: 1000 } }),
}));
jest.mock('../../services/savings', () => ({
  updateSavingsWithHistory: jest.fn(() => Promise.resolve()),
}));

describe('EditAvailableArsWizard', () => {
  beforeEach(() => {
    updateSavingsWithHistory.mockClear();
  });

  it('permite ingresar el saldo real, revisarlo y guardar la diferencia', async () => {
    const onClose = jest.fn();
    render(<EditAvailableArsWizard onClose={onClose} />);

    ['1', '2', '3', '4'].forEach((key) => {
      fireEvent.click(screen.getByRole('button', { name: key }));
    });

    fireEvent.click(screen.getByRole('button', { name: 'Revisar' }));

    expect(screen.getByText('Confirmá el ajuste')).toBeInTheDocument();
    expect(screen.getByText(/1\.234/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Guardar saldo' }));

    await waitFor(() => {
      expect(updateSavingsWithHistory).toHaveBeenCalledWith({
        currency: 'ARS',
        amount: 234,
        currentBalance: 1000,
        description: 'Ajuste manual de ARS disponibles',
        source: 'manualAdjustment',
      });
    });

    expect(await screen.findByText('¡Saldo actualizado!')).toBeInTheDocument();
  });
});
