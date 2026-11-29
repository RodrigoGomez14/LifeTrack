import { getCurrentUser } from './auth';
import { bulkUpdate, read, update } from './database';
import { buildDateISOUpdates } from '../domain/finances/dateISO';

const CHUNK_SIZE = 400;
let running = null;

export const isDateISOMigrated = async () => {
  const marker = await read('config/migrations/dateISO');
  return marker === true;
};

/**
 * Backfill de `dateISO` para movimientos, exchanges, compras de tarjeta y
 * pagos de resumen. Es idempotente: solo escribe registros que todavía no
 * tienen el campo. Marca `config/migrations/dateISO` al terminar.
 *
 * Se ejecuta una sola vez por cuenta (o reintenta si falló) y en background,
 * sin bloquear el arranque. Si cambia la sesión durante la migración, aborta
 * antes de escribir en el usuario equivocado.
 */
export const runDateISOMigration = () => {
  if (running) return running;

  const uid = getCurrentUser()?.uid;
  if (!uid) return Promise.resolve(null);

  running = (async () => {
    const [expenses, incomes, exchanges, cardTransactions, creditCardPayments] = await Promise.all([
      read('expenses'),
      read('incomes'),
      read('exchanges'),
      read('creditCards/transactions'),
      read('creditCardPayments'),
    ]);

    if (getCurrentUser()?.uid !== uid) return null;

    const { updates, counts } = buildDateISOUpdates({
      expenses,
      incomes,
      exchanges,
      cardTransactions,
      creditCardPayments,
    });

    const entries = Object.entries(updates);
    for (let index = 0; index < entries.length; index += CHUNK_SIZE) {
      if (getCurrentUser()?.uid !== uid) {
        throw new Error('La sesión cambió durante la migración de fechas');
      }

      await bulkUpdate(Object.fromEntries(entries.slice(index, index + CHUNK_SIZE)));
    }

    await update('config/migrations', {
      dateISO: true,
      dateISOVersion: 1,
      dateISOAt: new Date().toISOString(),
    });

    return {
      ...counts,
      total: Object.values(counts).reduce((sum, count) => sum + count, 0),
    };
  })().finally(() => {
    running = null;
  });

  return running;
};
