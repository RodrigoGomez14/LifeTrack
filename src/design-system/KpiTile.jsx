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
  action,
}) => (
  <Paper
    variant="outlined"
    sx={{
      p: 2.25,
      minHeight: 108,
      borderRadius: 3,
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'center',
      borderColor: hero ? alpha(accent, 0.3) : 'divider',
      bgcolor: hero ? alpha(accent, 0.06) : 'background.paper',
    }}
  >
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, mb: 0.75 }}>
      {icon}
      <Typography variant="caption" sx={{ fontWeight: 700, letterSpacing: 1, color: 'text.secondary' }}>
        {label}
      </Typography>
    </Box>
    <Typography
      variant={hero ? 'h4' : 'h5'}
      sx={{ fontWeight: 800, lineHeight: 1.1, color: valueColor || (hero ? accent : 'text.primary') }}
      noWrap
    >
      {value}
    </Typography>
    {sub && (
      <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5 }} noWrap>
        {sub}
      </Typography>
    )}
    {action}
  </Paper>
);

export default KpiTile;
