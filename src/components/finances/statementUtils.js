import { getFileUrl } from '../../services/storage';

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

  if (statement.downloadURL) {
    openInNewTab(statement.downloadURL);
    if (statement.storagePath) {
      try { await getFileUrl(statement.storagePath); } catch {}
    }
    return;
  }

  if (statement.storagePath) {
    try {
      const url = await getFileUrl(statement.storagePath);
      if (url) openInNewTab(url);
    } catch {}
  }
};
