import { useShallow } from 'zustand/react/shallow';
import { useStore } from '../store';

// Selecciona solo las slices de `userData` que necesita una pantalla. Con
// `useShallow`, un cambio de plantas no re-renderiza Finanzas, y viceversa.
export const useUserDataSlices = (...keys) => useStore(useShallow((state) => {
  const data = state.userData;
  if (!data) return null;

  const picked = {};
  keys.forEach((key) => {
    picked[key] = data[key];
  });
  return picked;
}));
