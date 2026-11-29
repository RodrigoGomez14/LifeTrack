import firebase from 'firebase/compat/app';
import 'firebase/compat/functions';
import '../firebase';

// La app ya inicializa Firebase en `src/firebase.js`; acá reutilizamos esa app.
// No hace falta tocar `firebase.js`: el servicio de Functions se registra con
// el import de `firebase/compat/functions`.
const functions = firebase.app().functions('us-central1');

/**
 * Manda el audio grabado al callable `analyzeVoice`.
 * Devuelve el movimiento estructurado:
 * { tipo, monto, categoria, descripcion, fecha, transcripcion }.
 */
export const analyzeVoice = async ({ audioBase64, mimeType, categories }) => {
  const callable = functions.httpsCallable('analyzeVoice');
  const result = await callable({ audioBase64, mimeType, categories });
  return result.data;
};
