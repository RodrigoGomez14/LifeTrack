import React from 'react';
import { Box, Typography, alpha } from '@mui/material';

/**
 * Encabezado de card para dashboards desktop.
 * Mismo patrón visual que usan Ahorros / Configuración / detalle de planta.
 */
export const CardHeader = ({ caption, title, titleSx, titleAccessory, action }) => (
  <Box
    sx={{
      px: 3,
      py: 2,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 2,
      borderBottom: 1,
      borderColor: 'divider',
      bgcolor: (t) => alpha(t.palette.primary.main, 0.06),
    }}
  >
    <Box sx={{ minWidth: 0 }}>
      {caption && (
        <Typography variant="caption" sx={{ fontWeight: 700, letterSpacing: 1, color: 'text.secondary' }}>
          {caption}
        </Typography>
      )}
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, flexWrap: 'wrap', minWidth: 0 }}>
        <Typography variant="subtitle1" sx={{ fontWeight: 700, lineHeight: 1.2, ...titleSx }}>
          {title}
        </Typography>
        {titleAccessory}
      </Box>
    </Box>
    {action}
  </Box>
);

/** Fila etiqueta / valor para bloques de datos. */
export const InfoRow = ({ label, value, sub, color }) => (
  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2, py: 1.25 }}>
    <Box sx={{ minWidth: 0 }}>
      <Typography variant="body2" sx={{ fontWeight: 600 }}>
        {label}
      </Typography>
      {sub && (
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
          {sub}
        </Typography>
      )}
    </Box>
    <Typography variant="body2" sx={{ fontWeight: 700, color, whiteSpace: 'nowrap' }}>
      {value}
    </Typography>
  </Box>
);
