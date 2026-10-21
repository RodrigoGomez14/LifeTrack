import { Box } from '@mui/material';
import {
  PAGE_BOTTOM_SPACE,
  PAGE_GUTTER,
  PAGE_MAX_WIDTH,
  PAGE_MAX_WIDTH_WIDE,
} from './layoutTokens';

/**
 * Contenedor estándar de página.
 * - Base: 600px centrados.
 * - `wide`: 1000px para páginas densas (tablas/grids).
 */
export const PageContainer = ({ wide = false, sx, children, ...props }) => (
  <Box
    sx={{
      width: '100%',
      maxWidth: wide ? PAGE_MAX_WIDTH_WIDE : PAGE_MAX_WIDTH,
      mx: 'auto',
      p: PAGE_GUTTER,
      pb: PAGE_BOTTOM_SPACE,
      ...sx,
    }}
    {...props}
  >
    {children}
  </Box>
);

export default PageContainer;
