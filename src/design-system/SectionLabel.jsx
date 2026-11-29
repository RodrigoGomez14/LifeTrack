import { Box, Typography, alpha } from '@mui/material';

/**
 * Etiqueta de sección mobile.
 *
 * Unifica el patrón "caption uppercase + tracking" que estaba repetido en cada
 * pantalla. En mobile es la forma de separar bloques sin agregar cards.
 */
export const SectionLabel = ({ children, action, accent, sx }) => (
  <Box
    sx={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 1.5,
      px: 0.5,
      mb: 1,
      ...sx,
    }}
  >
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0 }}>
      {accent && (
        <Box
          aria-hidden
          sx={{
            width: 3,
            height: 14,
            borderRadius: 999,
            bgcolor: accent,
            flexShrink: 0,
          }}
        />
      )}
      <Typography
        component="h2"
        sx={{
          fontSize: 11,
          fontWeight: 800,
          letterSpacing: 1.3,
          textTransform: 'uppercase',
          color: accent ? alpha(accent, 0.9) : 'text.secondary',
          lineHeight: 1.2,
        }}
      >
        {children}
      </Typography>
    </Box>
    {action}
  </Box>
);

export default SectionLabel;
