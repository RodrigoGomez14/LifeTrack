import { useStore } from '../store';
import { subscribeToUserCollectionByYear } from './database';
import { buildFinances, emptyUserData } from '../domain/userData';

// Cache de finanzas por año. En modo `query` solo se suscriben los años que
// las pantallas piden; en modo `full` (cuentas sin migrar) App mantiene el
// comportamiento anterior y este manager no se usa.
let mode = null;
const entries = new Map();

const rebuildStore = () => {
  if (mode !== 'query') return;

  const expenses = {};
  const incomes = {};

  entries.forEach((entry) => {
    Object.assign(expenses, entry.expenses);
    Object.assign(incomes, entry.incomes);
  });

  const finances = buildFinances(expenses, incomes);
  useStore.getState().updateUserData((prev) => ({
    ...(prev || emptyUserData()),
    finances,
  }));
};

const startYear = (year) => {
  const existing = entries.get(year);
  if (existing) return existing;

  const entry = {
    expenses: {},
    incomes: {},
    loadedExpenses: false,
    loadedIncomes: false,
    loaded: false,
    error: null,
    offs: [],
    promise: null,
    resolve: null,
    reject: null,
  };
  entry.promise = new Promise((resolve, reject) => {
    entry.resolve = resolve;
    entry.reject = reject;
  });
  entries.set(year, entry);

  const onError = (error) => {
    entry.error = error || new Error(`No se pudieron cargar las finanzas de ${year}`);
    entry.loaded = true;
    entry.reject(entry.error);
  };

  const maybeResolve = () => {
    if (entry.loadedExpenses && entry.loadedIncomes && !entry.loaded) {
      entry.loaded = true;
      entry.resolve();
    }
  };

  entry.offs.push(subscribeToUserCollectionByYear(
    'expenses',
    year,
    (data) => {
      entry.expenses = data || {};
      entry.loadedExpenses = true;
      rebuildStore();
      maybeResolve();
    },
    onError
  ));

  entry.offs.push(subscribeToUserCollectionByYear(
    'incomes',
    year,
    (data) => {
      entry.incomes = data || {};
      entry.loadedIncomes = true;
      rebuildStore();
      maybeResolve();
    },
    onError
  ));

  return entry;
};

export const setFinanceMode = (nextMode) => {
  mode = nextMode;
};

export const isFinanceYearLoaded = (year) => (
  mode !== 'query' || entries.get(year)?.loaded === true
);

export const ensureFinanceYear = (year) => {
  const numericYear = Number(year);
  if (!Number.isInteger(numericYear)) return Promise.resolve();
  if (mode !== 'query') return Promise.resolve();
  return startYear(numericYear).promise;
};

export const ensureFinanceYears = (years = []) => {
  const unique = [...new Set(
    years.map(Number).filter((year) => Number.isInteger(year))
  )];
  return Promise.all(unique.map(ensureFinanceYear));
};

export const resetFinanceYears = () => {
  entries.forEach((entry) => {
    entry.offs.forEach((off) => off());
    if (entry.resolve) entry.resolve();
  });
  entries.clear();
  mode = null;
};
