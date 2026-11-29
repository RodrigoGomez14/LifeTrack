import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Box, Typography, IconButton, Paper } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { motion, useReducedMotion } from 'framer-motion';
import CloseIcon from '@mui/icons-material/Close';
import { useIsDesktop } from '../../hooks/useIsDesktop';
import { SAFE_AREA_BOTTOM, SAFE_AREA_TOP } from '../../design-system/layoutTokens';
import LoadingOverlay from '../../design-system/LoadingOverlay';
import { SkipEnterProvider } from '../../design-system/AnimatedCard';
import {
  findSyntheticControl,
  isNativeActivationTarget,
  isTypingTarget,
  WIZARD_LIST_ITEM_SELECTOR,
  WIZARD_ROOT_SELECTOR,
} from '../../utils/keyboard';

// Duración de la salida: el wizard se va antes de navegar. Corto para no
// demorar el cierre, suficiente para que se sienta continuo.
const CLOSE_ANIMATION_MS = 200;
const CLOSE_ANIMATION_S = CLOSE_ANIMATION_MS / 1000;

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

const isOverlayOpen = (element) =>
  !!element?.closest?.(
    '.MuiPickersPopper-root, .MuiMenu-root, .MuiPopover-root, .MuiModal-root, [role="dialog"]'
  );

/**
 * Shell de los wizards.
 *
 * - Mobile: full-screen (como siempre).
 * - Desktop: sheet centrado sobre un backdrop.
 *
 * Dos modos:
 * - `bare`: el wizard ya trae su propio header / dots / contenido / footer como
 *   children y el shell solo aporta el marco. Es el modo para migrar los wizards
 *   existentes sin tocar su estructura interna.
 * - Composición por slots (`title` / `header` / `progress` / `footer`): para
 *   wizards nuevos o ya migrados.
 *
 * Teclado (desktop): `Esc` retrocede un paso (`onBack`) y, cuando ya no hay paso
 * anterior, cierra el wizard (`onClose`). Se ignora si hay un picker / menú /
 * dialog abierto encima.
 *
 * `busy`: mientras corre el guardado (submit) se superpone un loader
 * full-screen que bloquea toques, foco y atajos (Esc / Enter) hasta que el
 * wizard muestre el resultado. Evita dobles envíos y toques accidentales.
 */
const WizardShell = ({
  title,
  onClose,
  onBack,
  onEnter,
  children,
  footer,
  header,
  progress,
  contentSx,
  maxWidth = 560,
  zIndex,
  bare = false,
  busy = false,
  busyMessage = 'Guardando...',
  sx,
}) => {
  const theme = useTheme();
  const isDesktop = useIsDesktop();
  const resolvedZIndex = zIndex ?? theme.zIndex.modal;
  const paperRef = useRef(null);
  const lastFocusedRef = useRef(null);
  const reduceMotion = useReducedMotion();
  const [closing, setClosing] = useState(false);
  const closingRef = useRef(false);
  const closeTimerRef = useRef(null);

  // El cierre se anima antes de navegar. `closingRef` evita dobles cierres y
  // el timer se limpia si el wizard se desmonta por otro camino.
  const beginClose = useCallback(() => {
    if (busy || !onClose || closingRef.current) return;
    if (reduceMotion) {
      onClose();
      return;
    }
    closingRef.current = true;
    setClosing(true);
    closeTimerRef.current = setTimeout(() => onClose(), CLOSE_ANIMATION_MS);
  }, [busy, onClose, reduceMotion]);

  useEffect(() => () => {
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
  }, []);

  // Los wizards `bare` traen su propio header con un IconButton de Close.
  // Interceptamos ese click para animar la salida sin tocar los ~30 wizards.
  // Los dialogs anidados (pickers, menús) manejan su propio cierre.
  const interceptCloseClick = useCallback((event) => {
    if (busy || closingRef.current || !onClose) return;
    const button = event.target?.closest?.('button');
    if (!button) return;
    if (!button.querySelector('[data-testid="CloseIcon"]')) return;
    if (button.closest('[role="dialog"]')) return;
    event.preventDefault();
    event.stopPropagation();
    beginClose();
  }, [busy, onClose, beginClose]);

  useEffect(() => {
    if (!onBack && !onClose) return undefined;
    const onKeyDown = (event) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      // Mientras se guarda o ya se está cerrando, no hacemos nada.
      if (busy || closingRef.current) return;
      // Si hay un picker / menú / dialog encima, MUI maneja el Esc: no cerramos
      // ni retrocedemos el wizard.
      if (isOverlayOpen(event.target)) return;
      if (onBack) {
        event.preventDefault();
        onBack();
        return;
      }
      if (onClose) {
        event.preventDefault();
        beginClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onBack, onClose, busy, beginClose]);

  // Flujos keyboard-first:
  // - Enter = acción principal del paso (si el foco no está en un control).
  // - Enter/Espacio sobre una Card/Chip con rol = activarla.
  // - Shift+Enter queda libre para salto de línea en TextFields multiline.
  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.defaultPrevented) return;
      // No disparamos la acción principal mientras se guarda o se cierra.
      if (busy || closingRef.current) return;
      if (isOverlayOpen(event.target)) return;

      // Botones, links, selects y checkboxes nativos ya se activan solos (y no
      // deben burbujear a la Card que los contiene).
      if (isNativeActivationTarget(event.target)) return;

      // Enter/Espacio sobre controles custom (Cards, Chips): el navegador no
      // los activa solo, así que disparamos el click.
      const control = findSyntheticControl(event.target);
      if (control && (event.key === 'Enter' || event.key === ' ' || event.key === 'Spacebar')) {
        event.preventDefault();
        control.click();
        return;
      }

      if (event.key !== 'Enter') return;
      if (event.shiftKey || event.metaKey || event.ctrlKey || event.altKey) return;
      if (!onEnter) return;
      event.preventDefault();
      onEnter();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onEnter, busy]);

  // Listas de opciones: ArrowUp/ArrowDown mueven el foco entre las opciones del
  // paso actual. Se ignora si el foco está en un campo de texto, si hay un
  // overlay (picker/menú) o si el control ya manejó la tecla (grillas 2D).
  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.defaultPrevented) return;
      if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (busy || closingRef.current) return;
      if (isOverlayOpen(event.target)) return;
      if (isTypingTarget(event.target)) return;

      const active = document.activeElement;
      const root = active?.closest?.(WIZARD_ROOT_SELECTOR)
        || event.target?.closest?.(WIZARD_ROOT_SELECTOR)
        || (() => {
          const roots = document.querySelectorAll(WIZARD_ROOT_SELECTOR);
          return roots[roots.length - 1] || null;
        })();
      if (!root) return;

      const items = Array.from(root.querySelectorAll(WIZARD_LIST_ITEM_SELECTOR)).filter((el) => {
        if (el.getAttribute('aria-disabled') === 'true' || el.hasAttribute('disabled')) return false;
        if (el.hasAttribute('hidden') || el.closest('[hidden]')) return false;
        const style = window.getComputedStyle(el);
        return style.display !== 'none' && style.visibility !== 'hidden';
      });
      if (items.length === 0) return;

      const activeItem = active?.closest?.(WIZARD_LIST_ITEM_SELECTOR);
      const isRootFocused = active === root
        || active === paperRef.current
        || active === document.body;
      if (!activeItem && !isRootFocused) return;

      const isSelectedItem = (el) => (
        el.getAttribute('aria-checked') === 'true'
        || el.getAttribute('aria-selected') === 'true'
        || el.getAttribute('aria-pressed') === 'true'
      );
      const direction = event.key === 'ArrowDown' ? 1 : -1;

      let nextIndex;
      if (activeItem) {
        const index = items.indexOf(activeItem);
        if (index === -1) return;
        nextIndex = index + direction;
      } else {
        // Si el foco todavía no está en la lista, la base es la opción
        // seleccionada por defecto (la que se ve marcada), no la primera.
        const selectedIndex = items.findIndex(isSelectedItem);
        nextIndex = selectedIndex === -1
          ? (direction === 1 ? 0 : items.length - 1)
          : selectedIndex + direction;
      }
      if (nextIndex < 0 || nextIndex >= items.length) return;

      event.preventDefault();
      items[nextIndex].focus();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [busy]);

  // Desktop: el sheet es un diálogo. Mantenemos el foco adentro (Tab/Shift+Tab)
  // y lo devolvemos al elemento anterior al cerrar.
  useEffect(() => {
    if (!isDesktop) return undefined;
    const paper = paperRef.current;
    if (!paper) return undefined;

    lastFocusedRef.current = document.activeElement;

    const raf = requestAnimationFrame(() => {
      // Si un input del paso tomó el foco con autoFocus, lo respetamos.
      if (paper.contains(document.activeElement)) return;
      const firstSelectable = paper.querySelector('[data-wizard-selectable]:not([aria-disabled="true"])');
      // En listas multi-select (role=checkbox) con algo ya seleccionado no
      // robamos el foco: Enter debe ejecutar la acción principal del paso.
      // Sin selección previa, el foco va a la primera opción para poder elegir
      // con Enter/Espacio.
      const hasSelectedCheckbox = Array.from(
        paper.querySelectorAll('[data-wizard-selectable][role="checkbox"]')
      ).some((el) => el.getAttribute('aria-checked') === 'true');
      const preferred = firstSelectable?.getAttribute('role') === 'checkbox' && hasSelectedCheckbox
        ? null
        : firstSelectable;
      (preferred || paper).focus();
    });

    const onKeyDown = (event) => {
      if (event.key !== 'Tab') return;
      if (isOverlayOpen(document.activeElement)) return;

      const items = Array.from(paper.querySelectorAll(FOCUSABLE_SELECTOR)).filter(
        (el) => el.tabIndex !== -1 && (el.offsetParent !== null || el.getClientRects().length > 0)
      );
      if (items.length === 0) {
        event.preventDefault();
        paper.focus();
        return;
      }

      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;

      if (active === paper || !paper.contains(active)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
        return;
      }
      if (event.shiftKey && active === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKeyDown);
      const previous = lastFocusedRef.current;
      if (previous && document.contains(previous) && typeof previous.focus === 'function') {
        previous.focus();
      }
    };
  }, [isDesktop]);

  const frame = (inner) => {
    if (!isDesktop) {
      return (
        <Box
          component={motion.div}
          aria-busy={busy || undefined}
          data-wizard-root=""
          inert={busy || closing ? '' : undefined}
          initial={reduceMotion ? false : { y: '100%' }}
          animate={closing ? { y: '105%', opacity: 0.9 } : { y: 0, opacity: 1 }}
          transition={closing
            ? { duration: CLOSE_ANIMATION_S, ease: 'easeIn' }
            : { type: 'spring', stiffness: 380, damping: 38, mass: 0.9 }}
          onClickCapture={interceptCloseClick}
          sx={{
            position: 'fixed',
            inset: 0,
            bgcolor: 'background.default',
            userSelect: 'none',
            display: 'flex',
            flexDirection: 'column',
            zIndex: resolvedZIndex,
            // En la app instalada (iOS) el flujo ocupa toda la pantalla:
            // header bajo el notch y footer sobre el home indicator.
            pt: SAFE_AREA_TOP,
            pb: SAFE_AREA_BOTTOM,
            willChange: 'transform',
            ...sx,
          }}
        >
          {/* Contenedor flex con altura definida: permite que los pasos
              (height: 100% / flex: 1) se ajusten al alto disponible y no
              desborden por encima del padding del área segura inferior. */}
          {/* El swipe-up del contenedor ya anima la apertura: los elementos
              internos entran ya posicionados para no sumar animaciones. */}
          <SkipEnterProvider>
            <Box sx={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
              {inner}
            </Box>
          </SkipEnterProvider>
        </Box>
      );
    }

    return (
      <Box
        component={motion.div}
        onClick={onClose ? beginClose : undefined}
        initial={reduceMotion ? false : { opacity: 0 }}
        animate={{ opacity: closing ? 0 : 1 }}
        transition={{ duration: CLOSE_ANIMATION_S, ease: 'easeOut' }}
        sx={{
          position: 'fixed',
          inset: 0,
          bgcolor: 'rgba(0, 0, 0, 0.6)',
          backdropFilter: 'blur(4px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          p: 2,
          zIndex: resolvedZIndex,
          ...sx,
        }}
      >
        <Box
          component={motion.div}
          inert={closing ? '' : undefined}
          onClick={(event) => event.stopPropagation()}
          onClickCapture={interceptCloseClick}
          initial={reduceMotion ? false : { opacity: 0, scale: 0.96, y: 10 }}
          animate={closing ? { opacity: 0, scale: 0.98, y: 6 } : { opacity: 1, scale: 1, y: 0 }}
          transition={closing
            ? { duration: CLOSE_ANIMATION_S, ease: 'easeOut' }
            : { type: 'spring', stiffness: 420, damping: 34, mass: 0.8 }}
          sx={{ width: '100%', maxWidth }}
        >
          <Paper
            ref={paperRef}
            data-wizard-root=""
            tabIndex={-1}
            elevation={0}
            aria-busy={busy || undefined}
            inert={busy ? '' : undefined}
            sx={{
              width: '100%',
              maxHeight: '90vh',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
              borderRadius: 3,
              bgcolor: 'background.default',
              border: '1px solid',
              borderColor: 'divider',
              boxShadow: '0 24px 60px rgba(0, 0, 0, 0.5)',
              outline: 'none',
            }}
          >
            {inner}
          </Paper>
        </Box>
      </Box>
    );
  };

  // El overlay se portaliza a body para quedar por encima de todo (incluido el
  // backdrop de desktop y los portales de pickers/menús de MUI).
  const busyOverlay = busy
    ? createPortal(
        <LoadingOverlay open message={busyMessage} zIndex={resolvedZIndex + 1} />,
        document.body
      )
    : null;

  if (bare) {
    return (
      <>
        {frame(children)}
        {busyOverlay}
      </>
    );
  }

  return (
    <>
      {frame(
        <>
          {header || (
            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
                px: 2,
                py: 1.5,
                borderBottom: `1px solid ${theme.palette.divider}`,
              }}
            >
              <Box sx={{ width: 36 }} />
              <Typography variant="body2" sx={{ fontWeight: 600, flex: 1, textAlign: 'center' }}>
                {title}
              </Typography>
              <IconButton onClick={onClose ? beginClose : undefined} size="small" aria-label="Cerrar" sx={{ color: 'text.secondary' }}>
                <CloseIcon />
              </IconButton>
            </Box>
          )}

          {progress}

          <Box sx={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', overflow: 'auto', px: 3, pt: 2, ...contentSx }}>
            {children}
          </Box>

          {footer}
        </>
      )}
      {busyOverlay}
    </>
  );
};

export default WizardShell;
