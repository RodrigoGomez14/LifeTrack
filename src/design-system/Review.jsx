import { Box, Typography, alpha } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import EventOutlinedIcon from '@mui/icons-material/EventOutlined';

// Resuelve un color a partir de una clave del palette (ej: 'primary') o un hex.
export const resolveAccent = (theme, color) => {
  if (!color) return theme.palette.primary.main;
  return theme.palette[color]?.main || color;
};

// ── Esquema de revisión (contexto → fecha → datos → nota) ───────────────────

export const ReviewHeader = ({
  title = 'Revisar',
  subtitle = 'Verificá los datos antes de guardar',
}) => (
  <Box sx={{ textAlign: 'center' }}>
    <Typography variant="h6" sx={{ fontWeight: 700 }}>{title}</Typography>
    {subtitle && (
      <Typography variant="caption" color="text.secondary">{subtitle}</Typography>
    )}
  </Box>
);

export const ReviewSection = ({ label, action, children, sx }) => (
  <Box sx={{ minWidth: 0, ...sx }}>
    {(label || action) && (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, mb: 1 }}>
        {label && (
          <Typography variant="caption" sx={{ fontWeight: 700, letterSpacing: 1, color: 'text.secondary' }}>
            {label}
          </Typography>
        )}
        {action}
      </Box>
    )}
    {children}
  </Box>
);

export const ReviewStatGrid = ({ children, sx }) => (
  <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1, ...sx }}>
    {children}
  </Box>
);

// Tile centrado de dato. `sub` es para contexto corto (ej: "antes $10.000 · −$2.000").
// Si recibe `onClick` se vuelve un control real (role=button) y se puede
// activar con Enter/Espacio además del click.
export const ReviewStat = ({
  label,
  value,
  sub,
  color = 'primary',
  hero = false,
  valueSx,
  sx,
  onClick,
  ariaLabel,
}) => {
  const theme = useTheme();
  const c = resolveAccent(theme, color);
  const interactive = typeof onClick === 'function';

  return (
    <Box
      {...(interactive ? {
        role: 'button',
        tabIndex: 0,
        'data-wizard-list-item': '',
        'aria-label': ariaLabel,
        onClick,
        onKeyDown: (event) => {
          if (event.key === 'Enter' || event.key === ' ' || event.key === 'Spacebar') {
            event.preventDefault();
            onClick(event);
          }
        },
      } : {})}
      sx={{
        p: 1.5,
        minHeight: 88,
        borderRadius: 2,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        textAlign: 'center',
        border: `1px solid ${alpha(c, 0.24)}`,
        bgcolor: alpha(c, 0.07),
        ...(interactive ? {
          cursor: 'pointer',
          transition: 'border-color 140ms ease, background-color 140ms ease',
          '&:hover': { borderColor: alpha(c, 0.48), bgcolor: alpha(c, 0.12) },
          '&:focus-visible': { outline: `2px solid ${alpha(c, 0.6)}`, outlineOffset: 2 },
        } : {}),
        ...sx,
      }}
    >
      {label && (
        <Typography variant="caption" sx={{ fontWeight: 700, letterSpacing: 0.5, color: 'text.secondary', mb: 0.25 }}>
          {label}
        </Typography>
      )}
      <Typography
        variant={hero ? 'h4' : 'h5'}
        sx={{ fontWeight: 800, lineHeight: 1.1, color: c, maxWidth: '100%', wordBreak: 'break-word', ...valueSx }}
      >
        {value}
      </Typography>
      {sub && (
        <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5, lineHeight: 1.25 }}>
          {sub}
        </Typography>
      )}
    </Box>
  );
};

export const ReviewInfoList = ({ children, sx }) => (
  <Box
    sx={{
      borderRadius: 2,
      border: '1px solid',
      borderColor: 'divider',
      overflow: 'hidden',
      '& > *:not(:last-child)': { borderBottom: '1px solid', borderColor: 'divider' },
      ...sx,
    }}
  >
    {children}
  </Box>
);

export const ReviewInfoRow = ({ label, value, color, children, sx }) => {
  const content = children !== undefined ? children : value;
  const isPrimitive = typeof content === 'string' || typeof content === 'number';

  return (
    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2, px: 2, py: 1.25, ...sx }}>
      <Typography variant="body2" color="text.secondary" sx={{ flexShrink: 0 }}>
        {label}
      </Typography>
      {isPrimitive ? (
        <Typography variant="body2" sx={{ fontWeight: 600, textAlign: 'right', minWidth: 0, color }}>
          {content}
        </Typography>
      ) : (
        content
      )}
    </Box>
  );
};

// Fila compacta para elegir/editar la fecha en la pantalla de revisión.
export const ReviewDateRow = ({ label = 'Fecha', icon, children, sx }) => (
  <Box
    sx={{
      display: 'flex',
      alignItems: 'center',
      gap: 1.5,
      p: 1.5,
      borderRadius: 2,
      border: '1px solid',
      borderColor: 'divider',
      ...sx,
    }}
  >
    <Box sx={{ display: 'flex', color: 'text.secondary', flexShrink: 0 }}>
      {icon || <EventOutlinedIcon sx={{ fontSize: 20 }} />}
    </Box>
    <Typography variant="body2" sx={{ flex: 1, minWidth: 0 }}>
      {label}
    </Typography>
    <Box sx={{ width: 150, flexShrink: 0 }}>
      {children}
    </Box>
  </Box>
);
