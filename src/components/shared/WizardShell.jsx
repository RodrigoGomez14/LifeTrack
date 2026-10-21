import React from 'react';
import { Box, Typography, IconButton } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import CloseIcon from '@mui/icons-material/Close';

/**
 * Shell de los flujos full-screen (wizards).
 *
 * Hoy se ve igual en mobile y desktop por decisión de diseño. La versión
 * nativa desktop (sheet/modal centrado) queda pendiente y se resolverá acá,
 * no en cada wizard.
 */
const WizardShell = ({ title, onClose, children, footer, header, contentSx, sx }) => {
  const theme = useTheme();

  return (
    <Box
      sx={{
        position: 'fixed',
        inset: 0,
        bgcolor: 'background.default',
        userSelect: 'none',
        display: 'flex',
        flexDirection: 'column',
        zIndex: theme.zIndex.modal,
        ...sx,
      }}
    >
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
          <IconButton onClick={onClose} size="small" aria-label="Cerrar" sx={{ color: 'text.secondary' }}>
            <CloseIcon />
          </IconButton>
        </Box>
      )}

      <Box sx={{ flex: 1, overflow: 'auto', px: 3, pt: 2, ...contentSx }}>
        {children}
      </Box>

      {footer}
    </Box>
  );
};

export default WizardShell;
