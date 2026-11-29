import { useStore } from '../store';
import { subscribeToUserCollectionByYear, subscribeToUserPath } from './database';
import { buildExchanges, emptyUserData } from '../domain/userData';
import { isDateISOMigrated } from './dateISOMigration';

// Equivalente a financeYears pero para exchanges. En cuentas sin migrar carga
// la colección completa una vez; después de la migración usa queries por año.
let mode = null;
let initPromise = null;
let fullPromise = null;
let fullLoaded = false;
const entries = new Map();

const rebuildStore = () => {
  if (mode === 'full') return;

  const all = {};
  entries.forEach((entry) => {
    Object.assign(all, entry.data);
  });

  const exchanges = buildExchanges(all);
  useStore.getState().updateUserData((prev) => ({
    ...(prev || emptyUserData()),
    exchanges,
  }));
};

const loadFull = () => {
  if (fullPromise) return fullPromise;

  fullPromise = new Promise((resolve, reject) => {
    const off = subscribeToUserPath(
      'exchanges',
      (data) => {
        useStore.getState().updateUserData((prev) => ({
          ...(prev || emptyUserData()),
          exchanges: buildExchanges(data),
        }));
        fullLoaded = true;
        resolve();
      },
      (error) => {
        fullLoaded = true;
        reject(error || new Error('No se pudieron cargar los exchanges'));
      }
    );
    // El cleanup queda asociado al manager; resetExchangeYears lo libera.
    entries.set('__full__', { off });
  });

  return fullPromise;
};

const initMode = async () => {
  let migrated = false;
  try {
    migrated = await isDateISOMigrated();
  } catch {
    migrated = false;
  }

  mode = migrated ? 'query' : 'full';
  if (mode === 'full') await loadFull();
};

const startYear = (year) => {
  const existing = entries.get(year);
  if (existing?.promise) return existing;

  const entry = {
    data: {},
    loaded: false,
    error: null,
    off: null,
    promise: null,
    resolve: null,
  };
  entry.promise = new Promise((resolve) => { entry.resolve = resolve; });
  entries.set(year, entry);

  entry.off = subscribeToUserCollectionByYear(
    'exchanges',
    year,
    (data) => {
      entry.data = data || {};
      entry.loaded = true;
      rebuildStore();
      entry.resolve();
    },
    (error) => {
      entry.error = error || new Error(`No se pudieron cargar los exchanges de ${year}`);
      entry.loaded = true;
      entry.resolve();
    }
  );

  return entry;
};

export const isExchangeYearLoaded = (year) => (
  mode === 'full'
    ? fullLoaded
    : mode === 'query'
      ? entries.get(Number(year))?.loaded === true
      : false
);

export const ensureExchangeYear = async (year) => {
  const numericYear = Number(year);
  if (!Number.isInteger(numericYear)) return;

  if (!mode) {
    if (!initPromise) initPromise = initMode();
    await initPromise;
  }

  if (mode === 'full') {
    await loadFull();
    return;
  }

  await startYear(numericYear).promise;
};

export const ensureExchangeYears = (years = []) => {
  const unique = [...new Set(
    years.map(Number).filter((year) => Number.isInteger(year))
  )];
  return Promise.all(unique.map(ensureExchangeYear));
};

export const resetExchangeYears = () => {
  entries.forEach((entry) => {
    if (entry.off) entry.off();
    if (entry.resolve) entry.resolve();
  });
  entries.clear();
  mode = null;
  initPromise = null;
  fullPromise = null;
  fullLoaded = false;
};
