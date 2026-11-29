import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Box,
  CircularProgress,
  Dialog,
  IconButton,
  Tooltip,
  Typography,
  alpha,
  lighten,
} from '@mui/material';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import CloseIcon from '@mui/icons-material/Close';
import ZoomInIcon from '@mui/icons-material/ZoomIn';
import ZoomOutIcon from '@mui/icons-material/ZoomOut';
import RestartAltIcon from '@mui/icons-material/RestartAlt';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';

const MIN_SCALE = 1;
const MAX_SCALE = 5;
const ZOOM_STEP = 2;
const DOUBLE_TAP_SCALE = 2.5;
const DOUBLE_TAP_MS = 300;
const DRAG_THRESHOLD = 4;
const SWIPE_THRESHOLD = 60;

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

const distanceBetween = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);
const midpointBetween = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

const PHOTO_VARIANTS = {
  enter: { opacity: 0 },
  center: { opacity: 1 },
  exit: { opacity: 0 },
};

// Header de un panel. En comparación hay dos headers en la misma fila: el
// primero deja lugar al botón de cerrar y el segundo se separa con una línea.
const PhotoHeader = ({
  titleId,
  title,
  titleDetail,
  titleAccent,
  subtitle,
  galleryLength = 0,
  activeIndex = 0,
  compareMode = false,
  leadingSpace = true,
  divider = false,
  photoKey,
}) => (
  <Box
    sx={{
      position: 'relative',
      flex: 1,
      minWidth: 0,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      pl: leadingSpace ? { xs: 7, sm: 9 } : { xs: 1.5, sm: 2 },
      pr: compareMode ? { xs: 1.5, sm: 2 } : { xs: 7, sm: 9 },
      pt: 'calc(env(safe-area-inset-top) + 8px)',
      pb: 1.25,
      borderLeft: divider ? `1px solid ${alpha('#fff', 0.14)}` : 'none',
      background: titleAccent
        ? `linear-gradient(180deg, ${alpha(titleAccent, 0.42)} 0%, ${alpha(titleAccent, 0.2)} 100%)`
        : 'transparent',
      borderBottom: '1px solid',
      borderBottomColor: titleAccent
        ? alpha(titleAccent, 0.38)
        : 'transparent',
    }}
  >
    <Box
      key={photoKey}
      sx={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 0.4,
        minWidth: 0,
        maxWidth: '100%',
        textAlign: 'center',
        '@keyframes photoHeaderIn': {
          from: { opacity: 0, transform: 'translateY(-6px)' },
          to: { opacity: 1, transform: 'translateY(0)' },
        },
        animation: 'photoHeaderIn 240ms ease-out',
      }}
    >
      <Typography
        id={titleId}
        noWrap
        sx={{
          maxWidth: '100%',
          fontSize: compareMode ? { xs: 13.5, sm: 14 } : { xs: 15, sm: 16 },
          fontWeight: 800,
          lineHeight: 1.15,
          letterSpacing: -0.2,
          textShadow: '0 1px 8px rgba(0,0,0,0.45)',
        }}
      >
        {title || 'Foto ampliada'}
      </Typography>

      {titleDetail && (
        <Typography
          noWrap
          sx={{
            maxWidth: '100%',
            fontSize: compareMode ? 10.5 : 11.5,
            fontWeight: 800,
            letterSpacing: 0.4,
            lineHeight: 1.2,
            textTransform: 'uppercase',
            color: titleAccent
              ? lighten(titleAccent, 0.45)
              : alpha('#fff', 0.9),
            textShadow: '0 1px 6px rgba(0,0,0,0.35)',
          }}
        >
          {titleDetail}
        </Typography>
      )}

      {subtitle && (
        <Typography
          noWrap
          sx={{
            maxWidth: '100%',
            fontSize: compareMode ? 10.5 : 11.5,
            fontWeight: 600,
            lineHeight: 1.3,
            color: alpha('#fff', 0.62),
          }}
        >
          {subtitle}
        </Typography>
      )}
    </Box>

    {galleryLength > 1 && (
      <Typography
        sx={{
          position: 'absolute',
          right: { xs: 8, sm: 12 },
          top: '50%',
          transform: 'translateY(-50%)',
          px: 0.9,
          py: 0.25,
          borderRadius: 999,
          bgcolor: alpha('#fff', 0.1),
          fontSize: 11,
          fontWeight: 700,
          color: alpha('#fff', 0.78),
          fontVariantNumeric: 'tabular-nums',
        }}
      >
        {activeIndex + 1} / {galleryLength}
      </Typography>
    )}
  </Box>
);

/**
 * Panel de una foto con zoom y paneo independientes.
 *
 * En el modo comparación se montan dos paneles: cada uno conserva su propio
 * encuadre mientras se navega entre días. Los atajos +/-/0 actúan sobre el
 * panel activo (el último tocado), para no mover las dos fotos a la vez.
 */
const PhotoPane = ({
  open,
  src,
  alt,
  emptyMessage,
  dayNavigation = false,
  galleryLength = 0,
  hasPrev = false,
  hasNext = false,
  onPrevious,
  onNext,
  compareMode = false,
  active = true,
  onActivate,
  footerHint = '',
  shortcutHint = '',
  sx,
}) => {
  const viewportRef = useRef(null);
  const imgRef = useRef(null);
  const gestureRef = useRef(null);
  const pointersRef = useRef(new Map());
  const scaleRef = useRef(1);
  const offsetRef = useRef({ x: 0, y: 0 });
  const lastTapRef = useRef(0);
  const lastTouchRef = useRef(0);
  const loadedSrcRef = useRef(null);
  const failedSrcRef = useRef(null);
  const wasOpenRef = useRef(false);

  const hasImage = Boolean(src);

  const reduceMotion = useReducedMotion();

  const [scale, setScale] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [naturalSize, setNaturalSize] = useState({ width: 0, height: 0 });
  const [viewportSize, setViewportSize] = useState({ width: 0, height: 0 });
  const [viewportNode, setViewportNode] = useState(null);

  // El contenido del Dialog vive en un portal que puede montarse después de
  // los efectos del visor. El callback ref avisa cuando el nodo real existe
  // para medirlo y enganchar el ResizeObserver.
  const setViewportRef = useCallback((node) => {
    viewportRef.current = node;
    setViewportNode(node);
  }, []);

  // Algunas fotos cacheadas ya están completas antes de que React registre
  // `onLoad`; este callback sincroniza el tamaño real en cuanto hay nodo.
  const setImageRef = useCallback((node) => {
    imgRef.current = node;
    if (!node?.complete || !node.naturalWidth || !node.naturalHeight) return;
    loadedSrcRef.current = src;
    failedSrcRef.current = null;
    setNaturalSize({ width: node.naturalWidth, height: node.naturalHeight });
    setLoaded(true);
  }, [src]);

  const baseSize = React.useMemo(() => {
    if (!naturalSize.width || !naturalSize.height || !viewportSize.width || !viewportSize.height) {
      return null;
    }
    const ratio = Math.min(
      viewportSize.width / naturalSize.width,
      viewportSize.height / naturalSize.height
    );
    return {
      width: naturalSize.width * ratio,
      height: naturalSize.height * ratio,
    };
  }, [naturalSize, viewportSize]);

  // Limita el desplazamiento para que la foto ampliada no se pierda fuera de
  // la pantalla. Con escala 1 el offset siempre vuelve a cero. Si la foto
  // todavía no cargó (al navegar entre días) se conserva el encuadre actual
  // hasta poder medir el nuevo tamaño.
  const clampOffset = useCallback((nextScale, nextOffset) => {
    if (nextScale <= 1) return { x: 0, y: 0 };
    if (!baseSize || !viewportSize.width || !viewportSize.height) return nextOffset;
    const maxX = Math.max(0, (baseSize.width * nextScale - viewportSize.width) / 2);
    const maxY = Math.max(0, (baseSize.height * nextScale - viewportSize.height) / 2);
    return {
      x: clamp(nextOffset.x, -maxX, maxX),
      y: clamp(nextOffset.y, -maxY, maxY),
    };
  }, [baseSize, viewportSize]);

  const applyView = useCallback((nextScale, nextOffset) => {
    const clampedScale = clamp(nextScale, MIN_SCALE, MAX_SCALE);
    const clampedOffset = clampOffset(clampedScale, nextOffset);
    scaleRef.current = clampedScale;
    offsetRef.current = clampedOffset;
    setScale(clampedScale);
    setOffset(clampedOffset);
  }, [clampOffset]);

  // Escala alrededor de un punto concreto del viewport (relativo al centro).
  const zoomAtPoint = useCallback((nextScale, point = { x: 0, y: 0 }) => {
    const currentScale = scaleRef.current;
    const contentPoint = {
      x: (point.x - offsetRef.current.x) / currentScale,
      y: (point.y - offsetRef.current.y) / currentScale,
    };
    const clampedScale = clamp(nextScale, MIN_SCALE, MAX_SCALE);
    applyView(clampedScale, {
      x: point.x - contentPoint.x * clampedScale,
      y: point.y - contentPoint.y * clampedScale,
    });
  }, [applyView]);

  const resetView = useCallback(() => applyView(1, { x: 0, y: 0 }), [applyView]);

  const goToPrevious = useCallback(() => onPrevious?.(), [onPrevious]);
  const goToNext = useCallback(() => onNext?.(), [onNext]);

  // Al abrir el visor arranca sin zoom. Si ya estaba abierto y cambia la foto
  // (por ejemplo, al navegar entre días con las flechas), se conservan la
  // escala y el desplazamiento para seguir mirando la misma zona.
  useEffect(() => {
    if (!open) {
      wasOpenRef.current = false;
      return;
    }

    const justOpened = !wasOpenRef.current;
    wasOpenRef.current = true;

    if (justOpened) {
      scaleRef.current = 1;
      offsetRef.current = { x: 0, y: 0 };
      setScale(1);
      setOffset({ x: 0, y: 0 });
      lastTapRef.current = 0;
      pointersRef.current.clear();
      gestureRef.current = null;
      setIsPanning(false);
    }

    // Si se reabre la misma foto que ya estaba cargada, no se pierde la
    // imagen ni aparece un spinner que nunca termina.
    setLoaded(loadedSrcRef.current === src);
    setFailed(failedSrcRef.current === src);
    if (loadedSrcRef.current !== src) {
      setNaturalSize({ width: 0, height: 0 });
    }
  }, [open, src]);

  // Si el navegador pierde el foco en medio de un gesto, se descartan los
  // punteros activos para que el próximo arrastre no se interprete como pinch.
  useEffect(() => {
    if (!open) return undefined;
    const clearGesture = () => {
      pointersRef.current.clear();
      gestureRef.current = null;
      setIsPanning(false);
    };
    window.addEventListener('blur', clearGesture);
    return () => window.removeEventListener('blur', clearGesture);
  }, [open]);

  // Tamaño disponible para calcular el encuadre y los límites de arrastre.
  // Se engancha al nodo real del portal con `viewportNode`.
  useEffect(() => {
    if (!open || !viewportNode) return undefined;
    const update = () => setViewportSize({
      width: viewportNode.clientWidth,
      height: viewportNode.clientHeight,
    });
    update();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', update);
      return () => window.removeEventListener('resize', update);
    }
    const observer = new ResizeObserver(update);
    observer.observe(viewportNode);
    return () => observer.disconnect();
  }, [open, viewportNode]);

  // Si cambia el tamaño de la ventana (o el panel se achica al comparar) con
  // la foto ampliada, se reajusta el desplazamiento a los nuevos límites.
  useEffect(() => {
    if (!open || !baseSize) return;
    applyView(scaleRef.current, offsetRef.current);
  }, [open, baseSize, applyView]);

  // La rueda del mouse hace zoom sobre el punto donde está el cursor. Se usa
  // un listener nativo para poder llamar a preventDefault (React lo registra
  // como pasivo).
  useEffect(() => {
    if (!open) return undefined;
    const el = viewportRef.current;
    if (!el) return undefined;
    const handleWheel = (event) => {
      event.preventDefault();
      onActivate?.();
      const rect = el.getBoundingClientRect();
      const point = {
        x: event.clientX - rect.left - rect.width / 2,
        y: event.clientY - rect.top - rect.height / 2,
      };
      const delta = event.deltaY * (
        event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? rect.height : 1
      );
      const factor = Math.exp(-delta * 0.0015);
      zoomAtPoint(scaleRef.current * factor, point);
    };
    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => el.removeEventListener('wheel', handleWheel);
  }, [open, zoomAtPoint, viewportNode, onActivate]);

  // Atajos de teclado: +/- hace zoom y 0 restablece, sólo en el panel activo.
  // Las flechas y Tab los maneja la página (día y comparación).
  useEffect(() => {
    if (!open || !active) return undefined;
    const handleKeyDown = (event) => {
      if (event.defaultPrevented) return;
      if (event.key === '+' || event.key === '=') {
        event.preventDefault();
        zoomAtPoint(scaleRef.current * ZOOM_STEP);
      } else if (event.key === '-' || event.key === '_') {
        event.preventDefault();
        zoomAtPoint(scaleRef.current / ZOOM_STEP);
      } else if (event.key === '0') {
        event.preventDefault();
        resetView();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, active, resetView, zoomAtPoint]);

  const toLocalPoint = (event) => {
    const rect = viewportRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return {
      x: event.clientX - rect.left - rect.width / 2,
      y: event.clientY - rect.top - rect.height / 2,
    };
  };

  const handlePointerDown = (event) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    onActivate?.();
    const el = viewportRef.current;
    if (!el) return;
    try {
      el.setPointerCapture?.(event.pointerId);
    } catch {
      // Algunos navegadores no permiten capturar el puntero; el gesto sigue
      // funcionando mientras el dedo esté sobre el viewport.
    }
    pointersRef.current.set(event.pointerId, toLocalPoint(event));
    const points = Array.from(pointersRef.current.values());

    if (points.length === 1) {
      gestureRef.current = {
        type: 'pan',
        start: points[0],
        startOffset: { ...offsetRef.current },
        startScale: scaleRef.current,
        moved: false,
        pointerId: event.pointerId,
        time: Date.now(),
      };
      setIsPanning(scaleRef.current > 1);
    } else if (points.length === 2) {
      gestureRef.current = {
        type: 'pinch',
        startDistance: distanceBetween(points[0], points[1]),
        startMidpoint: midpointBetween(points[0], points[1]),
        startScale: scaleRef.current,
        startOffset: { ...offsetRef.current },
        moved: true,
      };
      setIsPanning(true);
    }
  };

  const handlePointerMove = (event) => {
    if (!pointersRef.current.has(event.pointerId)) return;
    pointersRef.current.set(event.pointerId, toLocalPoint(event));

    const gesture = gestureRef.current;
    if (!gesture) return;
    const points = Array.from(pointersRef.current.values());

    if (gesture.type === 'pinch' && points.length >= 2) {
      const nextDistance = distanceBetween(points[0], points[1]);
      if (!gesture.startDistance) return;
      const nextMidpoint = midpointBetween(points[0], points[1]);
      const nextScale = gesture.startScale * (nextDistance / gesture.startDistance);
      const contentPoint = {
        x: (gesture.startMidpoint.x - gesture.startOffset.x) / gesture.startScale,
        y: (gesture.startMidpoint.y - gesture.startOffset.y) / gesture.startScale,
      };
      applyView(nextScale, {
        x: nextMidpoint.x - contentPoint.x * nextScale,
        y: nextMidpoint.y - contentPoint.y * nextScale,
      });
      return;
    }

    if (gesture.type === 'pan') {
      const point = points[0];
      const dx = point.x - gesture.start.x;
      const dy = point.y - gesture.start.y;
      if (!gesture.moved && Math.hypot(dx, dy) > DRAG_THRESHOLD) {
        gesture.moved = true;
      }
      if (scaleRef.current <= 1) return;
      applyView(gesture.startScale, {
        x: gesture.startOffset.x + dx,
        y: gesture.startOffset.y + dy,
      });
    }
  };

  const handlePointerEnd = (event) => {
    const gesture = gestureRef.current;
    pointersRef.current.delete(event.pointerId);
    if (event.pointerType !== 'mouse') {
      lastTouchRef.current = Date.now();
    }

    // Con la foto entera a la vista no hay nada que desplazar: un swipe
    // horizontal pasa a la foto anterior/siguiente.
    if (
      gesture?.type === 'pan'
      && gesture.moved
      && scaleRef.current <= 1
      && galleryLength > 1
    ) {
      const endPoint = toLocalPoint(event);
      const dx = endPoint.x - gesture.start.x;
      const dy = endPoint.y - gesture.start.y;
      if (Math.abs(dx) > SWIPE_THRESHOLD && Math.abs(dx) > Math.abs(dy) * 1.4) {
        if (dx < 0 && hasNext) goToNext();
        else if (dx > 0 && hasPrev) goToPrevious();
      }
    }

    // Un toque simple (sin arrastre) en el celular se interpreta como el
    // primer toque de un doble tap para ampliar o restablecer.
    if (
      gesture?.type === 'pan'
      && !gesture.moved
      && event.pointerType !== 'mouse'
      && Date.now() - gesture.time < DOUBLE_TAP_MS + 100
    ) {
      const now = Date.now();
      const point = toLocalPoint(event);
      if (now - lastTapRef.current < DOUBLE_TAP_MS) {
        lastTapRef.current = 0;
        if (scaleRef.current > 1) {
          resetView();
        } else {
          zoomAtPoint(DOUBLE_TAP_SCALE, point);
        }
      } else {
        lastTapRef.current = now;
      }
    }

    const remaining = Array.from(pointersRef.current.values());
    if (remaining.length === 1) {
      gestureRef.current = {
        type: 'pan',
        start: remaining[0],
        startOffset: { ...offsetRef.current },
        startScale: scaleRef.current,
        moved: true,
      };
      setIsPanning(scaleRef.current > 1);
    } else {
      gestureRef.current = null;
      setIsPanning(false);
    }
  };

  // Cancelar o perder la captura no debe contar como un swipe ni dejar
  // punteros fantasma que conviertan el próximo arrastre en un pinch.
  const abortGesture = (event) => {
    if (event?.pointerId != null) pointersRef.current.delete(event.pointerId);
    gestureRef.current = null;
    if (pointersRef.current.size === 0) setIsPanning(false);
  };

  const handleLostPointerCapture = (event) => {
    if (!pointersRef.current.has(event.pointerId)) return;
    abortGesture(event);
  };

  const handleDoubleClick = (event) => {
    event.preventDefault();
    // En pantallas táctiles el doble toque ya se resolvió en `handlePointerEnd`;
    // el navegador puede emitir además un dblclick sintético.
    if (Date.now() - lastTouchRef.current < 500) return;
    if (scaleRef.current > 1) {
      resetView();
      return;
    }
    zoomAtPoint(DOUBLE_TAP_SCALE, toLocalPoint(event));
  };

  const canZoomOut = hasImage && scale > MIN_SCALE + 0.01;
  const canZoomIn = hasImage && scale < MAX_SCALE - 0.01;

  const defaultHint = !hasImage
    ? (dayNavigation ? (compareMode ? '← → mueven ambos' : '← → cambian de día') : '')
    : scale > 1
      ? 'Arrastrá para mover el encuadre'
      : dayNavigation
        ? (compareMode ? '← → mueven ambos' : 'Hacé zoom para arrastrar · ← → cambian de día')
        : galleryLength > 1
          ? 'Hacé zoom para arrastrar · Deslizá para cambiar de foto'
          : 'Hacé zoom con pellizco, rueda o doble toque para arrastrar';
  const hint = hasImage && scale > 1
    ? 'Arrastrá para mover el encuadre'
    : (footerHint || defaultHint);

  return (
    <Box
      onPointerDownCapture={onActivate}
      onFocusCapture={onActivate}
      sx={{
        position: 'relative',
        flex: 1,
        minWidth: 0,
        minHeight: 0,
        display: 'flex',
        flexDirection: 'column',
        ...sx,
      }}
    >
      <Box
        ref={setViewportRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={abortGesture}
        onLostPointerCapture={handleLostPointerCapture}
        onDragStart={(event) => event.preventDefault()}
        onDoubleClick={handleDoubleClick}
        sx={{
          position: 'relative',
          flex: 1,
          minHeight: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'hidden',
          touchAction: 'none',
          cursor: scale > 1 ? (isPanning ? 'grabbing' : 'grab') : 'zoom-in',
          userSelect: 'none',
          WebkitUserSelect: 'none',
          '&::after': {
            content: '""',
            position: 'absolute',
            inset: 0,
            pointerEvents: 'none',
            boxShadow: 'inset 0 0 60px rgba(0,0,0,0.35)',
          },
        }}
      >
        {!hasImage && (
          <Typography
            sx={{
              position: 'absolute',
              px: 3,
              textAlign: 'center',
              color: alpha('#fff', 0.66),
              fontSize: 14,
              fontWeight: 500,
            }}
          >
            {emptyMessage || 'No hay foto para este día'}
          </Typography>
        )}
        {hasImage && !loaded && !failed && (
          <CircularProgress
            size={28}
            sx={{ position: 'absolute', color: alpha('#fff', 0.55) }}
          />
        )}
        {hasImage && failed && (
          <Typography sx={{ position: 'absolute', color: alpha('#fff', 0.7), fontSize: 14 }}>
            No se pudo cargar la foto
          </Typography>
        )}
        <AnimatePresence initial={false}>
          {src && (
            <Box
              component={motion.div}
              key={src}
              variants={PHOTO_VARIANTS}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ duration: reduceMotion ? 0 : 0.34, ease: 'easeInOut' }}
              sx={{
                position: 'absolute',
                inset: 0,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                pointerEvents: 'none',
                willChange: 'opacity',
              }}
            >
              <Box
                component="img"
                ref={setImageRef}
                src={src}
                alt={alt || 'Foto ampliada'}
                draggable={false}
                onLoad={(event) => {
                  loadedSrcRef.current = src;
                  failedSrcRef.current = null;
                  setNaturalSize({
                    width: event.currentTarget.naturalWidth,
                    height: event.currentTarget.naturalHeight,
                  });
                  setLoaded(true);
                  setFailed(false);
                }}
                onError={() => {
                  loadedSrcRef.current = null;
                  failedSrcRef.current = src;
                  setFailed(true);
                }}
                sx={{
                  display: 'block',
                  maxWidth: '100%',
                  maxHeight: '100%',
                  width: 'auto',
                  height: 'auto',
                  objectFit: 'contain',
                  pointerEvents: 'none',
                  opacity: loaded ? 1 : 0,
                  transform: `translate3d(${offset.x}px, ${offset.y}px, 0) scale(${scale})`,
                  transformOrigin: 'center center',
                  transition: isPanning ? 'none' : 'transform 160ms ease-out, opacity 200ms ease',
                  willChange: 'transform',
                }}
              />
            </Box>
          )}
        </AnimatePresence>

        {galleryLength > 1 && (
          <>
            <IconButton
              aria-label="Foto anterior"
              disabled={!hasPrev}
              onClick={goToPrevious}
              onPointerDown={(event) => event.stopPropagation()}
              onDoubleClick={(event) => event.stopPropagation()}
              sx={{
                position: 'absolute',
                left: { xs: 4, sm: 12 },
                top: '50%',
                transform: 'translateY(-50%)',
                zIndex: 2,
                color: '#fff',
                bgcolor: alpha('#000', 0.4),
                backdropFilter: 'blur(6px)',
                '&:hover': { bgcolor: alpha('#000', 0.62) },
                '&.Mui-disabled': { color: alpha('#fff', 0.3), bgcolor: alpha('#000', 0.2) },
              }}
            >
              <ChevronLeftIcon />
            </IconButton>
            <IconButton
              aria-label="Foto siguiente"
              disabled={!hasNext}
              onClick={goToNext}
              onPointerDown={(event) => event.stopPropagation()}
              onDoubleClick={(event) => event.stopPropagation()}
              sx={{
                position: 'absolute',
                right: { xs: 4, sm: 12 },
                top: '50%',
                transform: 'translateY(-50%)',
                zIndex: 2,
                color: '#fff',
                bgcolor: alpha('#000', 0.4),
                backdropFilter: 'blur(6px)',
                '&:hover': { bgcolor: alpha('#000', 0.62) },
                '&.Mui-disabled': { color: alpha('#fff', 0.3), bgcolor: alpha('#000', 0.2) },
              }}
            >
              <ChevronRightIcon />
            </IconButton>
          </>
        )}
      </Box>

      <Box
        sx={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 0.25,
          pt: 0.5,
          pb: 'calc(env(safe-area-inset-bottom) + 10px)',
          flexShrink: 0,
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
          <Tooltip title="Alejar">
            <span>
              <IconButton
                aria-label="Alejar"
                disabled={!canZoomOut}
                onClick={() => zoomAtPoint(scaleRef.current / ZOOM_STEP)}
                sx={{ color: '#fff', '&.Mui-disabled': { color: alpha('#fff', 0.28) } }}
              >
                <ZoomOutIcon />
              </IconButton>
            </span>
          </Tooltip>
          <Tooltip title="Restablecer">
            <span>
              <IconButton
                aria-label="Restablecer zoom"
                disabled={!canZoomOut}
                onClick={resetView}
                sx={{ color: '#fff', '&.Mui-disabled': { color: alpha('#fff', 0.28) } }}
              >
                <RestartAltIcon />
              </IconButton>
            </span>
          </Tooltip>
          <Tooltip title="Acercar">
            <span>
              <IconButton
                aria-label="Acercar"
                disabled={!canZoomIn}
                onClick={() => zoomAtPoint(scaleRef.current * ZOOM_STEP)}
                sx={{ color: '#fff', '&.Mui-disabled': { color: alpha('#fff', 0.28) } }}
              >
                <ZoomInIcon />
              </IconButton>
            </span>
          </Tooltip>
        </Box>
        <Typography sx={{ fontSize: 11, color: alpha('#fff', 0.48), textAlign: 'center', px: 2 }}>
          {hint}
        </Typography>
        {shortcutHint && (
          <Typography
            sx={{
              fontSize: 10.5,
              fontWeight: 600,
              color: alpha('#fff', 0.38),
              textAlign: 'center',
              px: 2,
            }}
          >
            {shortcutHint}
          </Typography>
        )}
      </Box>
    </Box>
  );
};

/**
 * Visor de fotos a pantalla completa.
 *
 * Zoom con pellizco, rueda del mouse, doble toque/clic y botones. Cuando la
 * imagen está ampliada se puede arrastrar para recorrerla. El fondo negro y el
 * `object-fit: contain` permiten ver la foto completa sin recortes.
 *
 * Mientras el visor sigue abierto, cambiar de foto conserva el zoom y el
 * encuadre. Así, al navegar entre días, se puede seguir la misma zona de la
 * planta. El zoom recién se reinicia al cerrar y volver a abrir el visor.
 *
 * El header prioriza la información del día y se centra sobre un degradado
 * recto con el color de la etapa, tipo navbar: `title` es el dato principal
 * (fecha), `titleDetail` va como texto de color (día/semana de etapa) y
 * `subtitle` queda para el plano y el nombre.
 *
 * Con `compare` se muestra un segundo panel a la derecha con su propio zoom.
 * La página calcula qué foto corresponde según etapa/día; el visor sólo la
 * presenta. Las flechas siguen cambiando el día de la página y `Tab` abre o
 * cierra la comparación.
 */
const PhotoViewerDialog = ({
  open,
  onClose,
  photos,
  index = 0,
  src,
  title,
  titleDetail,
  titleAccent,
  subtitle,
  alt,
  emptyMessage,
  dayNavigation = false,
  compare = null,
  compareShortcutHint = '',
}) => {
  const titleId = React.useId();

  const gallery = React.useMemo(
    () => (Array.isArray(photos) ? photos.filter((photo) => photo?.src) : []),
    [photos]
  );
  const galleryLength = gallery.length;
  const [currentIndex, setCurrentIndex] = useState(index);

  const activeIndex = galleryLength > 0
    ? clamp(currentIndex, 0, galleryLength - 1)
    : 0;
  const activePhoto = galleryLength > 0 ? gallery[activeIndex] : null;
  const resolvedSrc = activePhoto?.src || src;
  const resolvedTitle = activePhoto?.title || title;
  const resolvedTitleDetail = activePhoto?.titleDetail || titleDetail;
  const resolvedTitleAccent = activePhoto?.titleAccent || titleAccent;
  const resolvedSubtitle = activePhoto?.subtitle || subtitle;
  const resolvedAlt = activePhoto?.alt || alt;
  const hasPrev = galleryLength > 1 && activeIndex > 0;
  const hasNext = galleryLength > 1 && activeIndex < galleryLength - 1;

  const compareMode = Boolean(compare);
  const [activePane, setActivePane] = useState('main');

  // La foto inicial la define quien abre el visor; después la navegación es
  // interna para no re-renderizar toda la página al cambiar de toma.
  useEffect(() => {
    if (!open) return;
    setCurrentIndex(clamp(Number(index) || 0, 0, Math.max(0, galleryLength - 1)));
  }, [open, index, galleryLength]);

  // Al cerrar la comparación (o al salir del visor) el panel principal vuelve
  // a ser el que recibe +/- en el teclado.
  useEffect(() => {
    if (!compareMode) setActivePane('main');
  }, [compareMode]);

  const navigateTo = useCallback((nextIndex) => {
    if (galleryLength < 2) return;
    setCurrentIndex(clamp(nextIndex, 0, galleryLength - 1));
  }, [galleryLength]);

  const goToPrevious = useCallback(() => navigateTo(activeIndex - 1), [activeIndex, navigateTo]);
  const goToNext = useCallback(() => navigateTo(activeIndex + 1), [activeIndex, navigateTo]);

  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullScreen
      aria-labelledby={titleId}
      PaperProps={{
        sx: {
          bgcolor: '#000',
          backgroundImage: 'none',
          overflow: 'hidden',
        },
      }}
    >
      <Box
        sx={{
          display: 'flex',
          flexDirection: 'column',
          height: '100%',
          minHeight: 0,
          bgcolor: '#000',
          color: '#fff',
        }}
      >
        <Box
          sx={{
            position: 'relative',
            display: 'flex',
            flexShrink: 0,
          }}
        >
          <IconButton
            onClick={onClose}
            aria-label="Cerrar foto"
            sx={{
              position: 'absolute',
              left: { xs: 4, sm: 8 },
              top: 'calc(env(safe-area-inset-top) + 4px)',
              zIndex: 3,
              color: '#fff',
              bgcolor: alpha('#000', 0.28),
              backdropFilter: 'blur(8px)',
              '&:hover': { bgcolor: alpha('#000', 0.48) },
            }}
          >
            <CloseIcon />
          </IconButton>

          <PhotoHeader
            titleId={titleId}
            title={resolvedTitle}
            titleDetail={resolvedTitleDetail}
            titleAccent={resolvedTitleAccent}
            subtitle={resolvedSubtitle}
            galleryLength={galleryLength}
            activeIndex={activeIndex}
            compareMode={compareMode}
            leadingSpace
            photoKey={`${resolvedTitle || 'foto'}-${activeIndex}`}
          />

          {compareMode && (
            <PhotoHeader
              title={compare.title}
              titleDetail={compare.titleDetail}
              titleAccent={compare.titleAccent}
              subtitle={compare.subtitle}
              compareMode
              leadingSpace={false}
              divider
              photoKey={`compare-${compare.title || 'foto'}`}
            />
          )}
        </Box>

        <Box
          sx={{
            display: 'flex',
            flex: 1,
            minHeight: 0,
          }}
        >
          <PhotoPane
            open={open}
            src={resolvedSrc}
            alt={resolvedAlt || resolvedTitle || 'Foto ampliada'}
            emptyMessage={emptyMessage}
            dayNavigation={dayNavigation}
            galleryLength={galleryLength}
            hasPrev={hasPrev}
            hasNext={hasNext}
            onPrevious={goToPrevious}
            onNext={goToNext}
            compareMode={compareMode}
            active={!compareMode || activePane === 'main'}
            onActivate={() => setActivePane('main')}
            footerHint={compareMode ? '← → mueven ambos · Tab cierra' : ''}
            shortcutHint={compareMode ? '' : compareShortcutHint}
          />

          {compareMode && (
            <PhotoPane
              open={open}
              src={compare.src}
              alt={compare.alt}
              emptyMessage={compare.emptyMessage}
              dayNavigation={dayNavigation}
              compareMode
              active={activePane === 'compare'}
              onActivate={() => setActivePane('compare')}
              footerHint="Sincronizado por etapa"
              sx={{ borderLeft: `1px solid ${alpha('#fff', 0.14)}` }}
            />
          )}
        </Box>
      </Box>
    </Dialog>
  );
};

export default PhotoViewerDialog;
