import WifiIcon from '@mui/icons-material/Wifi';
import HomeIcon from '@mui/icons-material/Home';
import ShoppingBasketIcon from '@mui/icons-material/ShoppingBasket';
import DirectionsBusIcon from '@mui/icons-material/DirectionsBus';
import AddCircleIcon from '@mui/icons-material/AddCircle';
import WorkIcon from '@mui/icons-material/Work';
import PersonIcon from '@mui/icons-material/Person';
import AttachMoneyIcon from '@mui/icons-material/AttachMoney';
import HelpIcon from '@mui/icons-material/Help';
import DriveEtaIcon from '@mui/icons-material/DriveEta';

// Etapas de cosecha: la planta deja de ocupar un lugar en el ambiente.
export const HARVESTED_STAGES = ['Secado', 'Curado', 'Enfrascado'];

// Función para formatear un monto de dinero
export const formatAmount = (amount, isUSD = false) => {
  if (amount === null || amount === undefined) return '0';
  
  // Si es un valor menor a 1000, mostrarlo normal
  if (Math.abs(amount) < 1000) {
    return new Intl.NumberFormat('es-AR', { 
      style: 'currency', 
      currency: isUSD ? 'USD' : 'ARS',
      maximumFractionDigits: 0
    }).format(amount).replace('ARS', '');
  }
  
  // Para valores más grandes, usar notación abreviada
  let absValue = Math.abs(amount);
  let sign = amount < 0 ? '-' : '';
  let symbol = isUSD ? 'USD ' : '$ ';
  
  if (absValue >= 1000000000) {
    // Mil millones o más (B)
    return `${sign}${symbol}${(absValue / 1000000000).toFixed(2)}B`;
  } else if (absValue >= 1000000) {
    // Millones (M)
    return `${sign}${symbol}${(absValue / 1000000).toFixed(2)}M`;
  } else if (absValue >= 1000) {
    // Miles (K)
    return `${sign}${symbol}${(absValue / 1000).toFixed(1)}k`;
  }
};

// Formato compacto para ejes de gráficos: $6M, $600k, USD 1.2M.
// Evita el clásico "$6000k" cuando el valor ya es un millón.
export const formatAxisAmount = (amount, isUSD = false) => {
  const value = Number(amount);
  if (!Number.isFinite(value)) return '';

  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  const prefix = isUSD ? 'USD ' : '$';
  const compact = (n, suffix) => {
    const rounded = Math.round(n * 10) / 10;
    return `${sign}${prefix}${Number.isInteger(rounded) ? rounded : rounded.toFixed(1)}${suffix}`;
  };

  if (abs >= 1_000_000_000) return compact(abs / 1_000_000_000, 'B');
  if (abs >= 1_000_000) return compact(abs / 1_000_000, 'M');
  if (abs >= 1_000) return compact(abs / 1_000, 'k');
  return `${sign}${prefix}${Math.round(abs)}`;
};

// Formatea string raw del teclado ("1500,50" → "$ 1.500,50")
export const formatAmountStr = (raw) => {
  if (!raw || raw === '0') return '$ 0';
  const parts = raw.split(',');
  const int = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return parts[1] !== undefined ? `$ ${int},${parts[1]}` : `$ ${int}`;
};

// Formatea un número sin símbolo de moneda (el prefijo lo pone el template)
// { abbreviate: true } → abrevia con k/M/B (para ARS)
// { abbreviate: false } → muestra número completo con separador de miles (para USD)
export const formatNumber = (amount, { abbreviate = true } = {}) => {
  if (amount === null || amount === undefined) return '0';
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '−' : '';
  if (abbreviate && abs >= 1_000_000_000) return `${sign}${(abs / 1_000_000_000).toFixed(2)}B`;
  if (abbreviate && abs >= 1_000_000) return `${sign}${(abs / 1_000_000).toFixed(2)}M`;
  if (abbreviate && abs >= 1000) return `${sign}${(abs / 1000).toFixed(1)}k`;
  return `${sign}${new Intl.NumberFormat('es-AR', { maximumFractionDigits: 0 }).format(abs)}`;
};
  
// Función para obtener el nombre del mes a partir de su número (1 para enero, 2 para febrero, etc.)
export const getMonthName = (monthNumber) => {
  const monthNames = [
    'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
    'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
  ];
  return monthNames[monthNumber - 1] || '';
};
  
// Función para convertir minutos en horas y minutos
export const formatMinutesToHours = (minutes) => {
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  return `${hours}h ${remainingMinutes}m`;
};

export const sumTransactionsByCategory = (transactions, category) => {
  let total = 0;
  transactions.forEach(transaction=>{
    if (transaction.category === category) {
      total += transaction.amount;
    }
  })
  return total;
};

export const getCategoryIcon = (category) => {
  switch (category) {
    case 'Auto':
      return <DriveEtaIcon />;
    case 'Servicios':
      return <WifiIcon />;
    case 'Indoor':
      return <HomeIcon />;
    case 'Supermercado':
      return <ShoppingBasketIcon />;
    case 'Transporte':
      return <DirectionsBusIcon />;
    case 'Extras':
      return <AddCircleIcon />;
    case 'Mercadopago':
      return '#03A9F4';
    case 'Efectivo':
      return '#43A047';
    case 'Transferencia':
      return '#E91E63';
    case 'Sueldo':
      return <WorkIcon />;
    case 'Freelance':
      return <AttachMoneyIcon />;
    case 'Camila':
      return <PersonIcon />;
    default:
      return <HelpIcon />;
  }
};

export function getPreviousMonday() {
  const currentDate = new Date();
  const currentDay = currentDate.getDay(); // 0 (Domingo) - 6 (Sábado)
  
  // Calcular el número de días que debemos restar para llegar al lunes
  const daysToMonday = (currentDay + 6) % 7; // Si es domingo, devuelve 6. Si es lunes, devuelve 0
  
  // Obtener el lunes anterior
  const previousMonday = new Date(currentDate);
  previousMonday.setDate(currentDate.getDate() - daysToMonday);

  return previousMonday;
}

// CHECK IF SEARCH CONTAINS WHITE SPACES
export const checkSearch =(search)=>{
  if (!search) return '';
  const raw = search.charAt(0) === '?' ? search.slice(1) : search;
  if (raw.includes('=')) {
    return new URLSearchParams(raw).get('id') || '';
  }
  return checkWhiteSpace(raw);
}

const checkWhiteSpace =(text)=>{
  
  var aux = text
  while(aux.indexOf('%20')!==-1){
      aux = aux.slice(0,aux.indexOf('%20')) + ' ' + aux.slice(aux.indexOf('%20')+3)
  }
  return aux
}


export const getDate = () =>{
  var date=new Date()
  const d = String(date.getDate()).padStart(2, '0');
  const m = String(date.getMonth()+1).padStart(2, '0');
  return `${d}/${m}/${date.getFullYear()}`
}

// Hora local en formato "HH:mm". Se guarda junto a la fecha de cada actividad
// de planta para poder ubicarla dentro del día.
export const getTime = () =>{
  const date = new Date()
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
}

export const convertToDetailedDate = (date) =>{
  const day = date.slice(0,date.indexOf('/'))
  const month = date.slice(date.indexOf('/')+1,-5)
  const year = date.slice(-4)
  const f = new Date(year,month-1,day)
  let meses = ["Enero","Febrero","Marzo","Abril","Mayo","Junio","Julio","Agosto","Septiembre","Octubre","Noviembre","Diciembre"]
  let diasSemana = ["Domingo","Lunes","Martes","Miércoles","Jueves","Viernes","Sábado"]
  return `${diasSemana[f.getDay()]} ${f.getDate()} de ${meses[f.getMonth()]} de ${f.getFullYear()}`
}

// ── Fechas ──────────────────────────────────────────────────────────────────
// Parser tolerante: DD/MM/YYYY, YYYY-MM-DD, ISO con hora/zona (se toma solo la
// parte de fecha), D-M-YYYY o Date. Construye siempre con componentes locales
// para que un "2026-03-05" no se corra un día en UTC-3.
// Devuelve Date o null si no es interpretable.
export const parseDate = (value) => {
  if (!value) return null;
  if (value instanceof Date) return isNaN(value.getTime()) ? null : new Date(value);
  if (typeof value !== 'string') return null;

  const trimmed = value.trim();

  // D/M/YYYY
  if (trimmed.includes('/')) {
    const [day, month, year] = trimmed.split('/').map((n) => parseInt(n, 10));
    return new Date(year, month - 1, day);
  }

  // YYYY-MM-DD o ISO (ej. "2025-09-25T03:00:00.000Z")
  const isoMatch = trimmed.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (isoMatch) {
    const [, year, month, day] = isoMatch;
    return new Date(parseInt(year, 10), parseInt(month, 10) - 1, parseInt(day, 10));
  }

  // D-M-YYYY (variante sin barras)
  if (/^\d{1,2}-\d{1,2}-\d{4}/.test(trimmed)) {
    const [day, month, year] = trimmed.split('-').map((n) => parseInt(n, 10));
    return new Date(year, month - 1, day);
  }

  const fallback = new Date(trimmed);
  return isNaN(fallback.getTime()) ? null : fallback;
};

// Formato canónico de persistencia: YYYY-MM-DD (sin hora ni zona).
// Toda escritura de fechas de tarjetas debe pasar por acá.
export const toISODate = (value) => {
  const d = value instanceof Date ? value : parseDate(value);
  if (!d || isNaN(d.getTime())) return '';
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

// Key de la semana que empieza el lunes (YYYY-MM-DD). La usa la actualización
// automática semanal de la foto de perfil: una sola actualización por semana.
export const getWeekStartKey = (value = new Date()) => {
  const d = value instanceof Date ? new Date(value) : parseDate(value);
  if (!d || isNaN(d.getTime())) return '';
  d.setHours(0, 0, 0, 0);
  const day = d.getDay();
  d.setDate(d.getDate() - ((day + 6) % 7));
  return toISODate(d);
};

// ── Imágenes ────────────────────────────────────────────────────────────────
// Pipeline único de compresión en cliente. Todo lo que se sube a Storage pasa
// por acá: menos peso = menos cuota consumida y galerías más rápidas.
// El canvas descarta además los metadatos EXIF (incluida la geolocalización).
//
// El plano cercano se mira con zoom en el visor: necesita más resolución que
// el resto para que el detalle no se convierta en blur. En vez de bajar la
// calidad a ciegas, cada toma tiene un presupuesto de bytes y el encoder busca
// la calidad más alta que entre en ese presupuesto.
export const PHOTO_PROFILES = {
  cercano: { maxDimension: 2048, maxBytes: 500 * 1024 },
  lejano: { maxDimension: 1600, maxBytes: 280 * 1024 },
  raices: { maxDimension: 1280, maxBytes: 180 * 1024 },
};
const DEFAULT_PHOTO_PROFILE = PHOTO_PROFILES.lejano;
const PHOTO_MAX_QUALITY = 0.9;
const PHOTO_MIN_QUALITY = 0.6;
const THUMB_MAX_DIMENSION = 320;
const THUMB_QUALITY = 0.75;
const PROFILE_MAX_DIMENSION = 400;
const PROFILE_QUALITY = 0.8;

const createCanvas = (width, height) => {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
};

const drawResized = (source, width, height) => {
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, 0, 0, width, height);
  return canvas;
};

// Bajar 12 MP a 2 MP en un solo drawImage pierde microcontraste y genera
// aliasing. Para fotos grandes reducimos en pasos de 2x; para thumbnails y
// perfiles (400 px) la pasada directa alcanza y evita canvas intermedios.
const resizeImage = (image, maxDimension) => {
  const width = image.naturalWidth || image.width;
  const height = image.naturalHeight || image.height;
  const scale = Math.min(1, maxDimension / Math.max(width, height));
  const targetWidth = Math.max(1, Math.round(width * scale));
  const targetHeight = Math.max(1, Math.round(height * scale));

  let source = image;
  let sourceWidth = width;
  let sourceHeight = height;
  let passes = 0;
  if (maxDimension >= 1024) {
    while (
      passes < 2
      && Math.max(sourceWidth, sourceHeight) / 2 >= Math.max(targetWidth, targetHeight)
    ) {
      sourceWidth = Math.round(sourceWidth / 2);
      sourceHeight = Math.round(sourceHeight / 2);
      source = drawResized(source, sourceWidth, sourceHeight);
      passes += 1;
    }
  }

  return drawResized(source, targetWidth, targetHeight);
};

const encodeCanvas = (canvas, type, quality) =>
  new Promise((resolve) => canvas.toBlob(resolve, type, quality));

// Safari (iOS incluido) NO encodea WebP en canvas: devuelve PNG en silencio e
// ignora el parámetro de calidad. Detectamos el soporte una sola vez con un
// canvas de 1x1 para no generar un PNG gigante en cada foto; si no hay WebP,
// caemos a JPEG, que todos los navegadores encodean respetando la calidad.
let webpEncodeSupportPromise;
const canEncodeWebp = () => {
  if (!webpEncodeSupportPromise) {
    webpEncodeSupportPromise = encodeCanvas(createCanvas(1, 1), 'image/webp', 0.8)
      .then((blob) => blob?.type === 'image/webp');
  }
  return webpEncodeSupportPromise;
};

// Busca la calidad más alta que entre en el presupuesto.
const encodeToBudget = async (canvas, maxBytes) => {
  const tryType = async (type) => {
    const ceiling = await encodeCanvas(canvas, type, PHOTO_MAX_QUALITY);
    if (!ceiling || ceiling.type !== type) return null;
    if (ceiling.size <= maxBytes) return ceiling;

    let low = PHOTO_MIN_QUALITY;
    let high = PHOTO_MAX_QUALITY;
    let best = null;

    // 4 pasos alcanzan para elegir la calidad con ~2% de precisión.
    for (let i = 0; i < 4; i += 1) {
      const quality = (low + high) / 2;
      const candidate = await encodeCanvas(canvas, type, quality);
      if (!candidate) break;
      if (candidate.size <= maxBytes) {
        best = candidate;
        low = quality;
      } else {
        high = quality;
      }
    }

    if (best) return best;

    // Ni con el piso entra: preferimos una toma algo más pesada antes que
    // seguir bajando la calidad y destruir el detalle.
    return encodeCanvas(canvas, type, low);
  };

  if (await canEncodeWebp()) {
    const webp = await tryType('image/webp');
    if (webp) return webp;
  }

  const jpeg = await tryType('image/jpeg');
  if (jpeg) return jpeg;

  throw new Error('No se pudo comprimir la imagen');
};

const drawToBlob = async (image, maxDimension, quality) => {
  const canvas = resizeImage(image, maxDimension);

  let webp;
  if (await canEncodeWebp()) {
    webp = await encodeCanvas(canvas, 'image/webp', quality);
    if (webp?.type === 'image/webp') return webp;
  }

  const jpeg = await encodeCanvas(canvas, 'image/jpeg', quality);
  return jpeg || webp;
};

// Extensión real del blob resultante (varía según lo que soporte el navegador).
export const imageExtension = (blob) => {
  if (blob?.type === 'image/jpeg') return 'jpg';
  if (blob?.type === 'image/png') return 'png';
  return 'webp';
};

// Decodifica un Blob en un <img>. Usa objectURL (no base64) y lo libera al cargar.
const loadImage = (blob) =>
  new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const image = new Image();
    image.onload = () => { URL.revokeObjectURL(url); resolve(image); };
    image.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Imagen inválida')); };
    image.src = url;
  });

const replaceExtension = (name, ext) => {
  const base = name.includes('.') ? name.slice(0, name.lastIndexOf('.')) : name;
  return `${base}.${ext}`;
};

// Foto de planta: devuelve la versión completa (con el perfil de la toma) y
// el thumbnail de grilla.
export const compressPhoto = async (blob, shotKey) => {
  const image = await loadImage(blob);
  const profile = PHOTO_PROFILES[shotKey] || DEFAULT_PHOTO_PROFILE;
  const [full, thumb] = await Promise.all([
    encodeToBudget(resizeImage(image, profile.maxDimension), profile.maxBytes),
    drawToBlob(image, THUMB_MAX_DIMENSION, THUMB_QUALITY),
  ]);
  return { full, thumb };
};

// Foto de perfil: un solo archivo chico, con nombre y tipo reales.
export const compressProfilePhoto = async (file) => {
  const image = await loadImage(file);
  const blob = await drawToBlob(image, PROFILE_MAX_DIMENSION, PROFILE_QUALITY);
  return new File([blob], replaceExtension(file.name || 'profile', imageExtension(blob)), { type: blob.type });
};

export const blobToDataUrl = (blob) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('No se pudo leer la imagen'));
    reader.readAsDataURL(blob);
  });

export const formatFileSize = (bytes) => {
  if (!bytes) return '0 KB';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};


  