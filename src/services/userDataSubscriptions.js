import { useStore } from '../store';
import { emptyUserData } from '../domain/userData';

// Slice manager para datos que no necesita Home. Cada slice se suscribe una
// sola vez por sesión y se cachea en el store; las pantallas que la necesitan
// se suspenden hasta que llega el primer valor (sin mostrar datos vacíos).
const applyPlantPart = (prev, part, data) => ({
  ...prev,
  plants: { ...prev.plants, [part]: data || {} },
});

const SLICES = {
  plantsActive: {
    path: 'plants/active',
    apply: (prev, data) => applyPlantPart(prev, 'active', data),
  },
  plantsHistory: {
    path: 'plants/history',
    apply: (prev, data) => applyPlantPart(prev, 'history', data),
  },
  plantsAditives: {
    path: 'plants/aditives',
    apply: (prev, data) => applyPlantPart(prev, 'aditives', data),
  },
  plantsAmbientes: {
    path: 'plants/ambientes',
    apply: (prev, data) => applyPlantPart(prev, 'ambientes', data),
  },
  plantsPlan: {
    path: 'plants/plan',
    apply: (prev, data) => applyPlantPart(prev, 'plan', data),
  },
  habits: {
    path: 'habits',
    apply: (prev, data) => ({ ...prev, habits: data || {} }),
  },
  savingsFunds: {
    path: 'savingsFunds',
    apply: (prev, data) => ({ ...prev, savingsFunds: data || {} }),
  },
  creditCardPayments: {
    path: 'creditCardPayments',
    apply: (prev, data) => ({ ...prev, creditCardPayments: data || {} }),
  },
};

const entries = new Map();
const combinedPromises = new Map();

const startSlice = (key) => {
  const slice = SLICES[key];
  if (!slice) throw new Error(`Slice desconocida: ${key}`);

  const existing = entries.get(key);
  if (existing) return existing;

  const entry = {
    loaded: false,
    error: null,
    off: null,
    promise: null,
    resolve: null,
  };
  entry.promise = new Promise((resolve) => { entry.resolve = resolve; });
  entries.set(key, entry);

  // Import dinámico: AppRoutes/SliceGate se pueden testear sin inicializar
  // Firebase. La suscripción real arranca recién cuando una pantalla la pide.
  import('./database')
    .then(({ subscribeToUserPath }) => {
      if (entries.get(key) !== entry) return;
      entry.off = subscribeToUserPath(
        slice.path,
        (data) => {
          useStore.getState().updateUserData((prev) => slice.apply(prev || emptyUserData(), data));
          if (!entry.loaded) {
            entry.loaded = true;
            entry.resolve();
          }
        },
        (error) => {
          entry.error = error || new Error(`No se pudo cargar ${key}`);
          entry.loaded = true;
          entry.resolve();
        }
      );
    })
    .catch((error) => {
      if (entries.get(key) !== entry) return;
      entry.error = error || new Error(`No se pudo cargar ${key}`);
      entry.loaded = true;
      entry.resolve();
    });

  return entry;
};

export const loadSlice = (key) => startSlice(key).loaded;

export const isSliceLoaded = (key) => entries.get(key)?.loaded === true;

export const getSliceError = (key) => entries.get(key)?.error || null;

// Promesa combinada y cacheada para el Suspense de SliceGate.
export const getPendingSlicesPromise = (keys) => {
  const pending = keys.filter((key) => !isSliceLoaded(key));
  if (pending.length === 0) return null;

  const cacheKey = [...pending].sort().join('|');
  if (!combinedPromises.has(cacheKey)) {
    const promise = Promise.all(pending.map((key) => startSlice(key).promise))
      .then(() => {
        combinedPromises.delete(cacheKey);
      });
    combinedPromises.set(cacheKey, promise);
  }

  return combinedPromises.get(cacheKey);
};

export const resetUserSliceSubscriptions = () => {
  entries.forEach((entry) => {
    if (entry.off) entry.off();
    if (entry.resolve) entry.resolve();
  });
  entries.clear();
  combinedPromises.clear();
};
