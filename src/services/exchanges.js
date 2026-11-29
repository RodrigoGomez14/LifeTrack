import * as db from './database';
import { getDate } from '../utils';
import { buildExchangeUpdates } from '../domain/finances/mutations';
import { withDateISO } from '../domain/finances/dateISO';

// === Exchanges (compra/venta de divisas) ===

export const addExchange = (data) => db.push('exchanges', withDateISO(data));

export const updateExchange = (id, data) => db.update(`exchanges/${id}`, withDateISO(data));

export const removeExchange = (id) => db.remove(`exchanges/${id}`);

// Exchange + saldo ARS + saldo USD + historiales en una sola operación.
// `arsDelta`/`usdDelta` van con signo según la operación.
export const addExchangeWithSavings = async ({
  exchange,
  arsDelta,
  usdDelta,
  currentARS,
  currentUSD,
}) => {
  const exchangeKey = db.generateKey('exchanges');
  const arsHistoryKey = db.generateKey('savings/amountARSHistory');
  const usdHistoryKey = db.generateKey('savings/amountUSDHistory');

  await db.bulkUpdate(buildExchangeUpdates({
    exchangeKey,
    exchange: withDateISO(exchange),
    arsDelta,
    usdDelta,
    currentARS,
    currentUSD,
    arsHistoryKey,
    usdHistoryKey,
    date: getDate(),
  }));

  return exchangeKey;
};
