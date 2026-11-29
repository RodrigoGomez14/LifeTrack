import {
  getPendingSlicesPromise,
  getSliceError,
  loadSlice,
  isSliceLoaded,
} from '../services/userDataSubscriptions';

/**
 * Suspende el render hasta que las slices requeridas tengan su primer valor.
 * Como las navegaciones usan `v7_startTransition`, React mantiene la pantalla
 * anterior visible mientras espera, en vez de mostrar un loader.
 */
const SliceGate = ({ slices, children }) => {
  if (!slices?.length) return children;

  slices.forEach((slice) => {
    if (!isSliceLoaded(slice)) loadSlice(slice);
  });

  const pending = getPendingSlicesPromise(slices);
  if (pending) throw pending;

  const error = slices.map(getSliceError).find(Boolean);
  if (error) throw error;

  return children;
};

export default SliceGate;
