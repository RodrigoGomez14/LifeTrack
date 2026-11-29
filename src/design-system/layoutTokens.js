// Tokens de layout compartidos por el shell y el design system.
// El único breakpoint estructural es `md` (900px).

export const DRAWER_WIDTH = 280;

export const APPBAR_HEIGHT = { xs: '56px', sm: '64px' };

// Áreas seguras de iOS (notch arriba, home indicator / multitarea abajo).
// `viewport-fit=cover` en index.html hace que env() devuelva valores reales en
// la app instalada. El mínimo (24px) garantiza aire visible incluso cuando el
// navegador no reporta inset (Chrome / Android) o no soporta env().
export const SAFE_AREA_TOP = 'env(safe-area-inset-top, 0px)';
export const SAFE_AREA_BOTTOM = 'max(env(safe-area-inset-bottom, 0px), 24px)';

// Espacio que ocupa el AppBar fijo (alto propio + notch).
export const APPBAR_SPACE = {
  xs: `calc(${APPBAR_HEIGHT.xs} + ${SAFE_AREA_TOP})`,
  sm: `calc(${APPBAR_HEIGHT.sm} + ${SAFE_AREA_TOP})`,
};

// Alto de la barra de período (MonthNav) que queda fija debajo del AppBar.
export const MONTH_NAV_SPACE = '53px';

export const BOTTOM_NAV_HEIGHT = 68;
export const BOTTOM_NAV_SPACE = `calc(${BOTTOM_NAV_HEIGHT}px + ${SAFE_AREA_BOTTOM})`;

// Anchos de contenido: 600 por defecto, 1000 para páginas densas (opt-in).
export const PAGE_MAX_WIDTH = 600;
export const PAGE_MAX_WIDTH_WIDE = 1000;
export const PAGE_GUTTER = 2;
export const PAGE_BOTTOM_SPACE = 8;

// ── Tokens mobile ──────────────────────────────────────────────────────────
// La app usa un único breakpoint estructural (`md`). Estos tokens son la
// fuente de verdad para targets, ritmo vertical y superficies en mobile.
// Ninguna pantalla debería inventar medidas mobile por su cuenta.

/** Mínimo recomendado por Apple HIG / Material para un target táctil. */
export const TAP_TARGET = 44;

/** Alto mínimo de una fila de lista mobile. */
export const MOBILE_ROW_HEIGHT = 56;

/** Separación vertical entre secciones de una página mobile. */
export const MOBILE_SECTION_GAP = 2.5;

/** Radio de tarjetas/superficies mobile. */
export const MOBILE_RADIUS = 3;

/** Radio de hojas/sheets mobile. */
export const MOBILE_SHEET_RADIUS = '20px';

/** Padding interno estándar de una card mobile. */
export const MOBILE_CARD_PADDING = 2;

/** Altura máxima recomendada para un chart en mobile. */
export const MOBILE_CHART_HEIGHT = 240;

/** Espacio inferior extra para acciones sticky sobre el BottomNav. */
export const MOBILE_ACTION_SPACE = 'calc(72px + env(safe-area-inset-bottom, 0px))';
