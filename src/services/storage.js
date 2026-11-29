import { storage } from '../firebase';
import { getCurrentUser } from './auth';

const requireUid = () => {
  const user = getCurrentUser();
  if (!user) throw new Error('No hay usuario autenticado');
  return user.uid;
};

const sanitizeName = (name) => String(name || '')
  .replace(/[^a-zA-Z0-9._-]/g, '_')
  .replace(/\.{2,}/g, '.')
  .replace(/^\.+/, '_')
  .slice(0, 120);

// Cache-Control inmutable: el navegador guarda cada foto para siempre y deja de
// pedirla al bucket en cada visita. Es lo que evita quemar banda de descarga.
// El contentType sale del archivo real: en iOS el canvas devuelve JPEG, no WebP.
const imageMetadata = (file) => ({
  contentType: file.type || 'application/octet-stream',
  cacheControl: 'public, max-age=31536000, immutable',
});

// ── Perfil ──

export const uploadProfilePhoto = async (file) => {
  const uid = requireUid();
  const safeName = `${Date.now()}_${sanitizeName(file.name)}`;
  const path = `profileImages/${uid}/${safeName}`;
  const uploadTask = await storage.ref(path).put(file, imageMetadata(file));
  return uploadTask.ref.getDownloadURL();
};

// ── Plantas ──

export const uploadPlantImage = async (file, plantId, filename) => {
  const uid = requireUid();
  const safePlantId = sanitizeName(plantId);
  const safeFilename = sanitizeName(filename);
  const path = `users/${uid}/plants/${safePlantId}/images/${safeFilename}`;
  const snapshot = await storage.ref(path).put(file, imageMetadata(file));
  return { downloadURL: await snapshot.ref.getDownloadURL(), storagePath: path };
};

// ── Resúmenes de tarjeta ──

export const uploadStatementPdf = async (file, cardId, yearMonth) => {
  const uid = requireUid();
  const safeCardId = sanitizeName(cardId);
  const safeName = `${safeCardId}_${yearMonth}_${sanitizeName(file.name.replace(/\s+/g, '_'))}`;
  const path = `users/${uid}/summaries/${safeName}`;
  await storage.ref(path).put(file, {
    contentType: 'application/pdf',
    customMetadata: { userId: uid, cardId, yearMonth },
  });
  return { storagePath: path, downloadURL: await storage.ref(path).getDownloadURL() };
};

// ── Backups ──

export const uploadBackup = async (blob, fileName) => {
  const uid = requireUid();
  const path = `backups/${uid}/${fileName}`;
  const ref = storage.ref(path);
  // contentType explícito para que las reglas de Storage puedan validarlo.
  // No-store: es una copia privada, no debe quedar en cachés intermedias.
  await ref.put(blob, {
    contentType: 'application/json',
    cacheControl: 'private, max-age=0, no-store',
  });
  return ref.getDownloadURL();
};

// ── Utilidades ──

export const getFileUrl = (storagePath) =>
  storage.ref(storagePath).getDownloadURL();
