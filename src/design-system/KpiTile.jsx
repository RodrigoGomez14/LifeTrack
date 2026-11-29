import { Box, Paper, Typography, alpha } from '@mui/material';

/**
 * Tile de KPI para dashboards desktop.
 * `hero` resalta el valor principal con el color de acento.
 */
export const KpiTile = ({
  icon,
  label,
  value,
  sub,
  accent = '#888',
  hero = false,
  valueColor,
  valueSx,
  subSx,
  action,
  headerAction,
  children,
}) => (
  <Paper
    variant="outlined"
    sx={{
      p: { xs: 1.75, md: 2.25 },
      minHeight: { xs: 96, md: 108 },
      borderRadius: 3,
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'flex-start',
      borderColor: hero ? alpha(accent, 0.3) : 'divider',
      bgcolor: hero ? alpha(accent, 0.06) : 'background.paper',
    }}
  >
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, mb: 0.75 }}>
      {icon}
      <Typography
        variant="caption"
        sx={{
          fontWeight: 700,
          letterSpacing: 1,
          color: 'text.secondary',
          fontSize: { xs: 11, md: 11 },
          lineHeight: 1.2,
          minWidth: 0,
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
        }}
      >
        {label}
      </Typography>
      {headerAction ? (
        <Box sx={{ ml: 'auto', display: 'flex', alignItems: 'center', flexShrink: 0 }}>
          {headerAction}
        </Box>
      ) : null}
    </Box>
    {/* El título queda fijo arriba; el bloque de contenido (valor, desglose,
        children o acción) se centra verticalmente en el alto restante. */}
    <Box
      sx={{
        flex: 1,
        minHeight: 0,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        minWidth: 0,
      }}
    >
      {children || (
        <>
          {value != null && value !== '' && (
            <Typography
              variant={hero ? 'h4' : 'h5'}
              sx={{
                fontSize: hero ? { xs: '1.6rem', md: '2.125rem' } : { xs: '1.22rem', md: '1.5rem' },
                fontWeight: 800,
                lineHeight: 1.1,
                color: valueColor || (hero ? accent : 'text.primary'),
                ...valueSx,
              }}
              noWrap
            >
              {value}
            </Typography>
          )}
          {sub && (
            <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5, ...subSx }} noWrap>
              {sub}
            </Typography>
          )}
        </>
      )}
      {action}
    </Box>
  </Paper>
);

export default KpiTile;
