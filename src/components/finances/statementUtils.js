import { getFileUrl } from '../../services/storage';

// Los downloadURL vienen de RTDB; si alguien pudiera escribir un valor
// malicioso, no queremos que termine en un href `javascript:` o en un dominio
// externo de phishing.
const isTrustedStorageUrl = (url) => {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:') return false;
    return parsed.hostname === 'firebasestorage.googleapis.com'
      || parsed.hostname === 'storage.googleapis.com'
      || parsed.hostname.endsWith('.firebasestorage.app');
  } catch {
    return false;
  }
};

const openInNewTab = (url) => {
  const link = document.createElement('a');
  link.href = url;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
};

/** Abre el PDF de un resumen. Usa la URL cacheada y la refresca en segundo plano. */
export const openStatementPdf = async (statement) => {
  if (!statement) return;

  if (isTrustedStorageUrl(statement.downloadURL)) {
    openInNewTab(statement.downloadURL);
    if (statement.storagePath) {
      try { await getFileUrl(statement.storagePath); } catch {}
    }
    return;
  }

  if (statement.storagePath) {
    try {
      const url = await getFileUrl(statement.storagePath);
      if (isTrustedStorageUrl(url)) openInNewTab(url);
    } catch {}
  }
};
