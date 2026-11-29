import { Paper, Typography, Box, Button, alpha } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import { useIsDesktop } from '../hooks/useIsDesktop';

export const SectionCard = ({ title, icon, action, children, sx }) => (
  <Paper
    variant="outlined"
    sx={{
      borderRadius: 3,
      overflow: 'hidden',
      height: '100%',
      display: 'flex',
      flexDirection: 'column',
      ...sx,
    }}
  >
    <Box
      sx={{
        px: 2,
        py: 1.75,
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: 1.5,
      }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, minWidth: 0 }}>
        {icon && (
          <Box
            sx={{
              width: 36,
              height: 36,
              borderRadius: 2,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              bgcolor: (t) => alpha(t.palette.primary.main, 0.12),
              color: 'primary.light',
              flexShrink: 0,
              '& .MuiSvgIcon-root': { fontSize: 20, color: 'primary.light !important' },
            }}
          >
            {icon}
          </Box>
        )}
        <Typography variant="subtitle1" sx={{ fontWeight: 700, lineHeight: 1.25 }} noWrap>
          {title}
        </Typography>
      </Box>
      {action}
    </Box>
    <Box sx={{ px: 2, pb: 2, flex: 1 }}>{children}</Box>
  </Paper>
);

export const DashedAddCard = ({ label, desc, onClick, accent }) => {
  const isDesktop = useIsDesktop();

  // Desktop conserva el botón centrado original; mobile usa una superficie más
  // grande con icono a la izquierda y target de 72 px.
  if (isDesktop) {
    return (
      <Button
        fullWidth
        variant="outlined"
        startIcon={<AddIcon />}
        onClick={onClick}
        sx={{
          py: desc ? 2.5 : 3,
          borderRadius: 2,
          borderStyle: 'dashed',
          textTransform: 'none',
          mb: 2,
          justifyContent: 'center',
        }}
      >
        <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', textAlign: 'left' }}>
          <Typography variant="body2" sx={{ fontWeight: 600, lineHeight: 1.3 }}>
            {label}
          </Typography>
          {desc && (
            <Typography variant="caption" color="text.secondary" sx={{ lineHeight: 1.3 }}>
              {desc}
            </Typography>
          )}
        </Box>
      </Button>
    );
  }

  return (
    <Button
      fullWidth
      variant="outlined"
      onClick={onClick}
      sx={{
        minHeight: desc ? 72 : 60,
        py: 1.5,
        px: 2,
        borderRadius: 3,
        borderStyle: 'dashed',
        borderWidth: 1.5,
        borderColor: accent ? alpha(accent, 0.4) : 'divider',
        bgcolor: accent ? alpha(accent, 0.04) : 'transparent',
        textTransform: 'none',
        mb: 2,
        justifyContent: 'flex-start',
        color: accent || 'text.primary',
        transition: 'background-color 120ms ease, border-color 120ms ease',
        '&:active': { bgcolor: accent ? alpha(accent, 0.1) : 'action.hover' },
        '@media (hover: hover)': {
          '&:hover': {
            borderColor: accent || 'primary.light',
            bgcolor: accent ? alpha(accent, 0.08) : 'action.hover',
          },
        },
      }}
    >
      <Box
        sx={{
          width: 40,
          height: 40,
          borderRadius: '50%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          bgcolor: accent ? alpha(accent, 0.14) : 'action.hover',
          color: accent || 'primary.light',
          flexShrink: 0,
          mr: 1.5,
        }}
      >
        <AddIcon sx={{ fontSize: 22 }} />
      </Box>
      <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', textAlign: 'left', minWidth: 0 }}>
        <Typography variant="body2" sx={{ fontWeight: 700, lineHeight: 1.3 }}>
          {label}
        </Typography>
        {desc && (
          <Typography variant="caption" color="text.secondary" sx={{ lineHeight: 1.35, mt: 0.15 }}>
            {desc}
          </Typography>
        )}
      </Box>
    </Button>
  );
};
