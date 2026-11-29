/**
 * Mapa de desplazamiento para la capa "lente" del GlassCard.
 *
 * El mapa es una imagen RGBA generada en un canvas:
 *  - R codifica el desplazamiento horizontal (128 = sin desplazamiento)
 *  - G codifica el desplazamiento vertical   (128 = sin desplazamiento)
 *  - B no se usa
 *  - A queda opaco
 *
 * `feDisplacementMap` calcula, por cada píxel:
 *   x' = x + scale * (R / 255 - 0.5)
 *   y' = y + scale * (G / 255 - 0.5)
 *
 * Por eso normalizamos el vector contra `2 * maxOffset` y después usamos
 * `scale = 2 * maxOffset`: así el desplazamiento final queda expresado en px.
 */

export interface LensMap {
  /** PNG en dataURL listo para el feImage del filtro SVG. */
  url: string;
  /** Tamaño CSS de la tarjeta al momento de generar el mapa. */
  width: number;
  height: number;
  /** Máximo desplazamiento en px (define el scale del filtro). */
  maxOffset: number;
}

export interface LensMapOptions {
  width: number;
  height: number;
  radius: number;
  rim: number;
  dpr?: number;
}

/** El pico de refracción del borde es 1.1 × rim. */
const RIM_GAIN = 1.1;
/** Caída no lineal desde el borde hacia el centro del cristal. */
const RIM_POWER = 2.6;
/** Magnificación central: 5% del vector hacia el centro. */
const MAGNIFICATION = 0.05;
/** Techo de resolución del mapa para no crear canvas gigantes. */
const MAX_MAP_EDGE = 1400;

interface RectField {
  /** Distancia positiva hacia el interior del rectángulo redondeado. */
  d: number;
  /** Normal unitaria apuntando hacia el interior. */
  nx: number;
  ny: number;
}

/**
 * Campo de distancia + normal interior de un rectángulo redondeado.
 * Se resuelve analíticamente para no muestrear el SDF 4 veces por píxel.
 */
function roundedRectField(
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
): RectField {
  const halfW = width / 2;
  const halfH = height / 2;
  const px = x - halfW;
  const py = y - halfH;
  const r = Math.min(radius, halfW, halfH);
  const qx = Math.abs(px) - (halfW - r);
  const qy = Math.abs(py) - (halfH - r);

  // Esquina: el punto cae en el cuadrado donde vive el arco.
  if (qx > 0 && qy > 0) {
    const cornerX = Math.sign(px) * (halfW - r);
    const cornerY = Math.sign(py) * (halfH - r);
    const dx = cornerX - px;
    const dy = cornerY - py;
    const distance = Math.hypot(dx, dy);

    if (distance < 1e-6) {
      // Centro exacto del arco: la normal es indefinida. Usamos la dirección
      // hacia el centro de la tarjeta, que es una aproximación estable.
      const length = Math.hypot(px, py) || 1;
      return { d: r, nx: -px / length, ny: -py / length };
    }

    return {
      d: r - distance,
      nx: dx / distance,
      ny: dy / distance,
    };
  }

  // Lados rectos: la normal apunta hacia el centro en el eje dominante.
  if (qx > qy) {
    return { d: halfW - Math.abs(px), nx: px > 0 ? -1 : 1, ny: 0 };
  }

  return { d: halfH - Math.abs(py), nx: 0, ny: py > 0 ? -1 : 1 };
}

const clamp01 = (value: number) => (value < 0 ? 0 : value > 1 ? 1 : value);

/**
 * Genera el mapa de la lente. Se llama desde un layout effect y desde el
 * ResizeObserver del GlassCard, nunca en cada frame.
 */
export function generateLensMap({
  width,
  height,
  radius,
  rim,
  dpr,
}: LensMapOptions): LensMap | null {
  if (typeof document === 'undefined' || width < 2 || height < 2) {
    return null;
  }

  const safeRadius = Math.max(0, Math.min(radius, width / 2, height / 2));
  // El rim no puede superar la mitad del lado corto: no quedaría centro.
  const safeRim = Math.max(1, Math.min(rim, width / 2, height / 2));

  const pixelRatio =
    dpr ?? (typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1);
  const resolution = Math.max(
    0.5,
    Math.min(pixelRatio, 2, MAX_MAP_EDGE / Math.max(width, height)),
  );
  const mapWidth = Math.max(2, Math.round(width * resolution));
  const mapHeight = Math.max(2, Math.round(height * resolution));

  // Magnificación máxima posible: 5% de la diagonal desde el centro.
  const maxMagnification =
    MAGNIFICATION * Math.hypot(width / 2, height / 2);
  const maxOffset = RIM_GAIN * safeRim + maxMagnification;
  const inverseSpan = 1 / (2 * maxOffset);

  const canvas = document.createElement('canvas');
  canvas.width = mapWidth;
  canvas.height = mapHeight;

  const context = canvas.getContext('2d');
  if (!context) {
    return null;
  }

  const image = context.createImageData(mapWidth, mapHeight);
  const data = image.data;
  const stepX = width / mapWidth;
  const stepY = height / mapHeight;

  for (let iy = 0; iy < mapHeight; iy += 1) {
    const y = (iy + 0.5) * stepY;
    const row = iy * mapWidth;

    for (let ix = 0; ix < mapWidth; ix += 1) {
      const x = (ix + 0.5) * stepX;
      const field = roundedRectField(x, y, width, height, safeRadius);

      // Refracción del borde: en d=0 el vector vale 1.1 × rim y cae con
      // potencia 2.6 hasta desaparecer en d=rim.
      const falloff =
        field.d < safeRim ? clamp01(1 - field.d / safeRim) : 0;
      const rimOffset = RIM_GAIN * safeRim * Math.pow(falloff, RIM_POWER);

      // Magnificación central del 5%: movemos el punto de muestreo hacia el
      // centro, así el fondo se percibe un 5% más grande.
      const magnifyX = (width / 2 - x) * MAGNIFICATION;
      const magnifyY = (height / 2 - y) * MAGNIFICATION;

      const offsetX = field.nx * rimOffset + magnifyX;
      const offsetY = field.ny * rimOffset + magnifyY;

      const index = (row + ix) * 4;
      data[index] = Math.round(clamp01(0.5 + offsetX * inverseSpan) * 255);
      data[index + 1] = Math.round(
        clamp01(0.5 + offsetY * inverseSpan) * 255,
      );
      data[index + 2] = 128;
      data[index + 3] = 255;
    }
  }

  context.putImageData(image, 0, 0);

  return {
    url: canvas.toDataURL('image/png'),
    width,
    height,
    maxOffset,
  };
}

let supportCache: boolean | null = null;

/**
 * Detecta si el navegador aplica de verdad `url(#filtro)` en backdrop-filter.
 *
 * CSS.supports() por sí solo no alcanza: Safari y Firefox aceptan la sintaxis
 * pero no renderizan filtros SVG referenciados sobre el backdrop. Por eso se
 * excluyen explícitamente WebKit y Gecko.
 */
export function supportsUrlBackdropFilter(): boolean {
  if (supportCache !== null) {
    return supportCache;
  }

  if (
    typeof window === 'undefined' ||
    typeof CSS === 'undefined' ||
    typeof CSS.supports !== 'function'
  ) {
    supportCache = false;
    return supportCache;
  }

  const parsed =
    CSS.supports('backdrop-filter', 'url(#glass-probe)') ||
    CSS.supports('-webkit-backdrop-filter', 'url(#glass-probe)');

  if (!parsed) {
    supportCache = false;
    return supportCache;
  }

  const userAgent = navigator.userAgent;
  const isIOS = /iPhone|iPad|iPod/.test(userAgent);
  const isSafari =
    /Safari/.test(userAgent) &&
    !/Chrome|Chromium|CriOS|Edg|OPR|Arc/.test(userAgent);
  const isFirefox = /Firefox|FxiOS/.test(userAgent);

  supportCache = !isIOS && !isSafari && !isFirefox;
  return supportCache;
}
