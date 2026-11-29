'use strict';

const { onCall, HttpsError } = require('firebase-functions/v2/https');
const { defineSecret, defineString } = require('firebase-functions/params');

const {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  UserFacingError,
  transcribeAudio,
  extractMovement,
} = require('./ai');

const GROQ_KEY = defineSecret('GROQ_KEY');
const LIFETRACK_UID = defineString('LIFETRACK_UID', { default: '' });

const MAX_AUDIO_BYTES = 5 * 1024 * 1024;
const MAX_BASE64_LENGTH = Math.ceil((MAX_AUDIO_BYTES * 4) / 3) + 16;

const ALLOWED_MIME = new Set([
  'audio/webm',
  'audio/ogg',
  'audio/mp4',
  'audio/mpeg',
  'audio/wav',
  'audio/x-m4a',
]);

const sanitizeList = (list, fallback) => {
  if (!Array.isArray(list) || list.length === 0) return fallback;

  const clean = list
    .filter((item) => typeof item === 'string')
    .map((item) => item.trim())
    .filter(Boolean)
    .map((item) => item.slice(0, 40))
    .slice(0, 20);

  return clean.length ? clean : fallback;
};

/**
 * Callable para el dictado desde la app.
 *
 * Recibe el audio grabado en el wizard, lo transcribe y devuelve el movimiento
 * estructurado. No escribe en Realtime Database: el wizard lo revisa y lo
 * guarda con los servicios existentes.
 */
exports.analyzeVoice = onCall({
  region: 'us-central1',
  secrets: [GROQ_KEY],
  timeoutSeconds: 60,
  memory: '512MiB',
  maxInstances: 2,
}, async (request) => {
  if (!request.auth) {
    throw new HttpsError('unauthenticated', 'Iniciá sesión para usar el dictado.');
  }

  const ownerUid = String(LIFETRACK_UID.value() || '').trim();
  if (!/^[A-Za-z0-9_-]{1,128}$/.test(ownerUid)) {
    throw new HttpsError(
      'failed-precondition',
      'Falta configurar LIFETRACK_UID en la función.',
    );
  }
  if (request.auth.uid !== ownerUid) {
    throw new HttpsError('permission-denied', 'No autorizado para usar el dictado.');
  }

  try {
    const data = request.data || {};
    const audioBase64 = String(data.audioBase64 || '');
    const rawMime = String(data.mimeType || 'audio/webm');
    const mimeType = rawMime.split(';')[0].trim().toLowerCase();

    if (!audioBase64) {
      throw new HttpsError('invalid-argument', 'Falta el audio.');
    }
    if (audioBase64.length > MAX_BASE64_LENGTH) {
      throw new HttpsError('invalid-argument', 'El audio es demasiado grande (máximo 5 MB).');
    }
    if (!ALLOWED_MIME.has(mimeType)) {
      throw new HttpsError('invalid-argument', 'Formato de audio no soportado.');
    }

    const buffer = Buffer.from(audioBase64, 'base64');
    if (buffer.length === 0) {
      throw new HttpsError('invalid-argument', 'El audio llegó vacío.');
    }
    if (buffer.length > MAX_AUDIO_BYTES) {
      throw new HttpsError('invalid-argument', 'El audio es demasiado grande (máximo 5 MB).');
    }

    const categories = {
      expense: sanitizeList(data.categories?.expense, EXPENSE_CATEGORIES),
      income: sanitizeList(data.categories?.income, INCOME_CATEGORIES),
    };

    const apiKey = GROQ_KEY.value();

    let transcription;
    try {
      transcription = await transcribeAudio(buffer, mimeType, apiKey);
    } catch (error) {
      console.error('[analyzeVoice] Transcripción falló:', error?.message || error);
      throw new HttpsError(
        'unavailable',
        'No pude transcribir el audio. Probá de nuevo o cargalo manualmente.',
      );
    }

    let movement;
    try {
      movement = await extractMovement(transcription, categories, apiKey);
    } catch (error) {
      if (error instanceof UserFacingError) {
        throw new HttpsError('invalid-argument', error.message);
      }
      throw error;
    }

    return {
      tipo: movement.tipo === 'gasto' ? 'expense' : 'income',
      monto: movement.amount,
      categoria: movement.category,
      descripcion: movement.description,
      fecha: movement.date,
      transcripcion: transcription,
    };
  } catch (error) {
    if (error instanceof HttpsError) throw error;

    console.error('[analyzeVoice] Error:', error?.message || error);
    throw new HttpsError('internal', 'No pude procesar el audio. Probá de nuevo.');
  }
});
