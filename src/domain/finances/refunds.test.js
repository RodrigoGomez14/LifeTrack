import {
  buildRefundUpdates,
  getRefundableRemaining,
  getRefundedAmount,
  getRefundEntries,
} from './refunds';

describe('getRefundedAmount / getRefundableRemaining', () => {
  it('lee el acumulado y calcula lo que falta devolver', () => {
    const tx = { amount: 1000, refundAmount: 350 };
    expect(getRefundedAmount(tx)).toBe(350);
    expect(getRefundableRemaining(tx)).toBe(650);
  });

  it('nunca devuelve un restante negativo', () => {
    expect(getRefundableRemaining({ amount: 100, refundAmount: 150 })).toBe(0);
  });

  it('tolera gastos sin devoluciones', () => {
    expect(getRefundedAmount({ amount: 1000 })).toBe(0);
    expect(getRefundableRemaining({ amount: 1000 })).toBe(1000);
  });
});

describe('getRefundEntries', () => {
  it('ordena el historial nuevo de la devolución más vieja a la más nueva', () => {
    const entries = getRefundEntries({
      amount: 1000,
      refundAmount: 300,
      refunds: {
        b: { amount: 200, date: '05/11/2026', dateISO: '2026-11-05', description: 'Segunda' },
        a: { amount: 100, date: '01/11/2026', dateISO: '2026-11-01', description: 'Primera' },
      },
    });

    expect(entries.map((entry) => entry.amount)).toEqual([100, 200]);
    expect(entries[0]).toMatchObject({ description: 'Primera', key: 'a' });
  });

  it('expone la devolución vieja como una única entrada', () => {
    const entries = getRefundEntries({
      amount: 1000,
      refundAmount: 200,
      refundDate: '15/11/2026',
      refundDateISO: '2026-11-15',
      refundDescription: 'Devolución de psicologa',
    });

    expect(entries).toEqual([{
      key: 'legacy',
      amount: 200,
      date: '15/11/2026',
      dateISO: '2026-11-15',
      description: 'Devolución de psicologa',
    }]);
  });

  it('devuelve una lista vacía sin devoluciones', () => {
    expect(getRefundEntries({ amount: 1000 })).toEqual([]);
  });
});

describe('buildRefundUpdates', () => {
  const base = {
    expenseKey: 'e1',
    amount: 150,
    alreadyRefunded: 200,
    currentSavings: 1000,
    refundKey: 'r2',
    savingsHistoryKey: 'h1',
    date: '17/11/2026',
    dateISO: '2026-11-17',
    description: 'Segunda devolución',
  };

  it('acumula el monto y guarda la devolución individual', () => {
    const { updates, totalRefunded, newSavings } = buildRefundUpdates(base);

    expect(totalRefunded).toBe(350);
    expect(newSavings).toBe(1150);
    expect(updates['expenses/e1/refundAmount']).toBe(350);
    expect(updates['expenses/e1/refundDescription']).toBe('Segunda devolución');
    expect(updates['expenses/e1/refundDate']).toBe('17/11/2026');
    expect(updates['expenses/e1/refundDateISO']).toBe('2026-11-17');
    expect(updates['expenses/e1/hasRefund']).toBe(true);
    expect(updates['expenses/e1/refunds/r2']).toEqual({
      amount: 150,
      date: '17/11/2026',
      dateISO: '2026-11-17',
      description: 'Segunda devolución',
    });
    expect(updates['savings/amountARS']).toBe(1150);
    expect(updates['savings/amountARSHistory/h1']).toMatchObject({
      amount: 150,
      newTotal: 1150,
      source: 'refund',
    });
  });

  it('migra la devolución previa al historial detallado', () => {
    const { updates } = buildRefundUpdates({
      ...base,
      previousRefund: {
        amount: 200,
        date: '10/11/2026',
        dateISO: '2026-11-10',
        description: 'Primera devolución',
      },
    });

    expect(updates['expenses/e1/refunds/legacy']).toEqual({
      amount: 200,
      date: '10/11/2026',
      dateISO: '2026-11-10',
      description: 'Primera devolución',
    });
  });

  it('falla sin gasto o con monto inválido', () => {
    expect(() => buildRefundUpdates({ ...base, expenseKey: '' })).toThrow('Gasto inválido');
    expect(() => buildRefundUpdates({ ...base, amount: 0 })).toThrow('Monto de devolución inválido');
  });
});
