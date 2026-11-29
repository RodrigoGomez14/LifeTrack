import firebase from 'firebase/compat/app';
import { auth } from '../firebase';

// === Sesión ===

export const signInWithEmail = (email, password) =>
  auth.signInWithEmailAndPassword(email, password);

export const signUpWithEmail = async ({ email, password, displayName }) => {
  const credential = await auth.createUserWithEmailAndPassword(email, password);
  if (displayName) {
    await credential.user.updateProfile({ displayName });
  }
  return credential;
};

// Errores de popup que conviene reintentar con redirect como último recurso.
const POPUP_REDIRECT_FALLBACK_CODES = new Set([
  'auth/popup-blocked',
  'auth/operation-not-supported-in-this-environment',
  'auth/web-storage-unsupported',
]);

export const signInWithGoogle = async () => {
  const provider = new firebase.auth.GoogleAuthProvider();

  try {
    return await auth.signInWithPopup(provider);
  } catch (error) {
    if (POPUP_REDIRECT_FALLBACK_CODES.has(error?.code)) {
      await auth.signInWithRedirect(provider);
      return null;
    }
    throw error;
  }
};

// Debe llamarse al montar la pantalla de login para completar el redirect.
export const getGoogleRedirectResult = () => auth.getRedirectResult();

export const signOut = () => auth.signOut();

// === Recuperación de password ===

export const sendPasswordReset = (email) =>
  auth.sendPasswordResetEmail(email);

// === Perfil ===

export const updateDisplayName = (displayName) =>
  auth.currentUser.updateProfile({ displayName });

export const updatePhotoURL = (photoURL) =>
  auth.currentUser.updateProfile({ photoURL });

// === Suscripción a cambios de auth ===

export const subscribeToAuthChanges = (callback) =>
  auth.onAuthStateChanged(callback);

// === Lectura directa ===

export const getCurrentUser = () => auth.currentUser;
