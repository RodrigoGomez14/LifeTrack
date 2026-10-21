// Tokens de layout compartidos por el shell y el design system.
// El único breakpoint estructural es `md` (900px).

export const DRAWER_WIDTH = 280;

export const APPBAR_HEIGHT = { xs: '56px', sm: '64px' };

export const BOTTOM_NAV_HEIGHT = 62;
export const BOTTOM_NAV_SPACE = `calc(${BOTTOM_NAV_HEIGHT}px + env(safe-area-inset-bottom, 0px))`;

// Anchos de contenido: 600 por defecto, 1000 para páginas densas (opt-in).
export const PAGE_MAX_WIDTH = 600;
export const PAGE_MAX_WIDTH_WIDE = 1000;
export const PAGE_GUTTER = 2;
export const PAGE_BOTTOM_SPACE = 8;
