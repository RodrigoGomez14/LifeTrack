import { Box, Typography, Avatar, alpha } from '@mui/material';

/** Fila label / detalle / valor usada en las cards de insights. */
export const InsightRow = ({ icon, label, value, sub, accent = '#888', valueColor }) => (
  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, py: 1.25 }}>
    <Avatar sx={{ width: 32, height: 32, bgcolor: alpha(accent, 0.12), color: accent }}>
      {icon}
    </Avatar>
    <Box sx={{ flex: 1, minWidth: 0 }}>
      <Typography variant="caption" sx={{ fontWeight: 700, letterSpacing: 0.5, color: 'text.secondary', display: 'block' }}>
        {label}
      </Typography>
      <Typography variant="body2" sx={{ fontWeight: 600 }} noWrap>
        {sub}
      </Typography>
    </Box>
    <Typography variant="body2" sx={{ fontWeight: 700, whiteSpace: 'nowrap', color: valueColor }}>
      {value}
    </Typography>
  </Box>
);

export default InsightRow;
