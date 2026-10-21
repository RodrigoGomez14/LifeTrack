import { useMediaQuery } from '@mui/material';
import { useTheme } from '@mui/material/styles';

/**
 * Única decisión estructural de la app: desktop >= 900px.
 * Las micro-adaptaciones internas de un componente pueden seguir usando `sm`.
 */
export const useIsDesktop = () => {
  const theme = useTheme();
  return useMediaQuery(theme.breakpoints.up('md'));
};
