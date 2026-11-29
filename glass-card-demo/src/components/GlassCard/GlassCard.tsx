import {
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type {
  CSSProperties,
  HTMLAttributes,
  ReactNode,
  RefObject,
} from 'react';
import styles from './GlassCard.module.css';
import { generateLensMap, supportsUrlBackdropFilter } from './lens';
import type { LensMap } from './lens';

export type GlassLayer =
  | 'shadow'
  | 'blur'
  | 'lens'
  | 'tint'
  | 'rim'
  | 'ink';

export type GlassLayers = Record<GlassLayer, boolean>;

export interface GlassCardProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  /** Opacidad del tinte. Se clampa al rango 0.06 – 0.22. */
  tint?: number;
  /** Permite apagar capas individualmente. */
  layers?: Partial<GlassLayers>;
  /** Variante de tinta y superficies. */
  theme?: 'light' | 'dark';
  /** Radio de la tarjeta en px. */
  radius?: number;
  /** Ancho del rim de la lente en px. */
  lensRim?: number;
}

const DEFAULT_LAYERS: GlassLayers = {
  shadow: true,
  blur: true,
  lens: true,
  tint: true,
  rim: true,
  ink: true,
};

const DEFAULT_TINT = 0.12;
const DEFAULT_RADIUS = 28;
const DEFAULT_LENS_RIM = 44;
export const GLASS_TINT_MIN = 0.06;
export const GLASS_TINT_MAX = 0.22;

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

/**
 * Mide la tarjeta y recalcula el mapa de la lente cuando cambia de tamaño.
 * La generación se agenda en un rAF para no bloquear el ResizeObserver.
 */
function useLensMap(
  targetRef: RefObject<HTMLDivElement>,
  enabled: boolean,
  supported: boolean,
  radius: number,
  rim: number,
): LensMap | null {
  const [map, setMap] = useState<LensMap | null>(null);

  useLayoutEffect(() => {
    const element = targetRef.current;

    // Fallback de la capa 3: si el navegador no aplica url() al backdrop,
    // ni siquiera se genera el mapa y el resto de las capas sigue igual.
    if (!enabled || !supported || !element) {
      setMap(null);
      return undefined;
    }

    let frame = 0;
    let disposed = false;
    let lastWidth = 0;
    let lastHeight = 0;

    const schedule = () => {
      if (disposed) {
        return;
      }

      const rect = element.getBoundingClientRect();
      const width = Math.round(rect.width);
      const height = Math.round(rect.height);

      if (width < 2 || height < 2) {
        return;
      }

      if (width === lastWidth && height === lastHeight) {
        return;
      }

      lastWidth = width;
      lastHeight = height;
      cancelAnimationFrame(frame);

      frame = requestAnimationFrame(() => {
        if (disposed) {
          return;
        }
        setMap(generateLensMap({ width, height, radius, rim }));
      });
    };

    // Primera medición antes del paint: evita ver el vidrio sin lente.
    schedule();

    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', schedule);
      return () => {
        disposed = true;
        cancelAnimationFrame(frame);
        window.removeEventListener('resize', schedule);
      };
    }

    const observer = new ResizeObserver(schedule);
    observer.observe(element);

    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [targetRef, enabled, supported, radius, rim]);

  return map;
}

/**
 * <GlassCard> — seis capas independientes:
 *
 *  1. Sombra    → contacto con la página y elevación.
 *  2. Blur      → backdrop-filter: blur + saturate + brightness.
 *  3. Lente     → filtro SVG con mapa de desplazamiento canvas + aberración.
 *  4. Tinte     → velo blanco translúcido configurable (6% – 22%).
 *  5. Rim light → insets luminosos y brillo radial en el canto.
 *  6. Tinta     → texto con mix-blend-mode.
 */
export default function GlassCard({
  children,
  tint = DEFAULT_TINT,
  layers,
  theme = 'light',
  radius = DEFAULT_RADIUS,
  lensRim = DEFAULT_LENS_RIM,
  className,
  style,
  ...rest
}: GlassCardProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const rawId = useId();

  // El id del filtro debe ser único: varias tarjetas pueden convivir en la
  // misma página y cada una tiene su propio mapa.
  const filterId = useMemo(
    () => `lg-lens-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`,
    [rawId],
  );

  // Se evalúa una sola vez en el cliente. Safari/Firefox quedan fuera por
  // limitación real de render, no por falta de sintaxis.
  const [lensSupported] = useState(() => supportsUrlBackdropFilter());

  const merged = { ...DEFAULT_LAYERS, ...layers };
  const safeTint = Number.isFinite(tint)
    ? clamp(tint, GLASS_TINT_MIN, GLASS_TINT_MAX)
    : DEFAULT_TINT;

  const lensMap = useLensMap(
    cardRef,
    merged.lens,
    lensSupported,
    radius,
    lensRim,
  );

  // Capa 2 + capa 3 en una única declaración. Si se aplicaran en elementos
  // anidados, el backdrop-filter interno crearía otro backdrop root y la
  // cadena se rompería. Si url() no está soportado, la capa 3 se omite y la
  // capa 2 sigue funcionando.
  const backdrop = [
    merged.blur ? 'blur(2px) saturate(1.8) brightness(1.06)' : '',
    lensMap ? `url(#${filterId})` : '',
  ]
    .filter(Boolean)
    .join(' ');

  const cssVars = {
    '--lg-radius': `${radius}px`,
    '--lg-tint': safeTint.toFixed(3),
  } as CSSProperties;

  const rootStyle: CSSProperties = {
    ...cssVars,
    ...style,
  };

  if (backdrop) {
    rootStyle.backdropFilter = backdrop;
    rootStyle.WebkitBackdropFilter = backdrop;
  }

  const rootClassName = [
    styles.card,
    theme === 'dark' ? styles.dark : '',
    merged.shadow ? styles.shadow : '',
    merged.tint ? styles.tint : '',
    merged.rim ? styles.rim : '',
    merged.ink ? styles.ink : '',
    className ?? '',
  ]
    .filter(Boolean)
    .join(' ');

  const filterScale = (lensMap?.maxOffset ?? 0) * 2;

  return (
    <div
      ref={cardRef}
      className={rootClassName}
      style={rootStyle}
      data-glass-theme={theme}
      {...rest}
    >
      {lensMap ? (
        <svg
          className={styles.filterHost}
          aria-hidden="true"
          focusable="false"
        >
          <defs>
            {/*
              Capa 3 — Lente.

              feImage inyecta el mapa canvas. Tres feDisplacementMap aplican
              el mismo mapa con escalas distintas para separar los canales:
              R 1.15×, G 1× y B 0.85×. Esa diferencia es la aberración
              cromática del borde. Después cada canal se aísla con
              feColorMatrix y se recombinan los tres con feBlend (screen).
            */}
            <filter
              id={filterId}
              x="0"
              y="0"
              width="100%"
              height="100%"
              filterUnits="objectBoundingBox"
              primitiveUnits="userSpaceOnUse"
              colorInterpolationFilters="sRGB"
            >
              <feImage
                href={lensMap.url}
                x="0"
                y="0"
                width={lensMap.width}
                height={lensMap.height}
                preserveAspectRatio="none"
                result="lensMap"
              />

              <feDisplacementMap
                in="SourceGraphic"
                in2="lensMap"
                scale={filterScale * 1.15}
                xChannelSelector="R"
                yChannelSelector="G"
                result="shiftRed"
              />
              <feDisplacementMap
                in="SourceGraphic"
                in2="lensMap"
                scale={filterScale}
                xChannelSelector="R"
                yChannelSelector="G"
                result="shiftGreen"
              />
              <feDisplacementMap
                in="SourceGraphic"
                in2="lensMap"
                scale={filterScale * 0.85}
                xChannelSelector="R"
                yChannelSelector="G"
                result="shiftBlue"
              />

              <feColorMatrix
                in="shiftRed"
                type="matrix"
                values="1 0 0 0 0
                        0 0 0 0 0
                        0 0 0 0 0
                        0 0 0 1 0"
                result="channelRed"
              />
              <feColorMatrix
                in="shiftGreen"
                type="matrix"
                values="0 0 0 0 0
                        0 1 0 0 0
                        0 0 0 0 0
                        0 0 0 1 0"
                result="channelGreen"
              />
              <feColorMatrix
                in="shiftBlue"
                type="matrix"
                values="0 0 0 0 0
                        0 0 0 0 0
                        0 0 1 0 0
                        0 0 0 1 0"
                result="channelBlue"
              />

              <feBlend
                in="channelRed"
                in2="channelGreen"
                mode="screen"
                result="redGreen"
              />
              <feBlend
                in="redGreen"
                in2="channelBlue"
                mode="screen"
                result="lensOutput"
              />
            </filter>
          </defs>
        </svg>
      ) : null}

      <div className={styles.content}>{children}</div>
    </div>
  );
}
