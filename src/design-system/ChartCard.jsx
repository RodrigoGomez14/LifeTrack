import { Box, Paper, Typography } from '@mui/material';

/** Card con caption + título para envolver gráficos. */
export const ChartCard = ({ caption, title, children, sx }) => (
  <Paper variant="outlined" sx={{ borderRadius: 3, overflow: 'hidden', ...sx }}>
    <Box sx={{ px: 2.5, pt: 2, pb: 0.5 }}>
      <Typography variant="caption" sx={{ fontWeight: 700, letterSpacing: 1, color: 'text.secondary' }}>
        {caption}
      </Typography>
      <Typography variant="subtitle1" sx={{ fontWeight: 700, lineHeight: 1.2 }}>
        {title}
      </Typography>
    </Box>
    {children}
  </Paper>
);

export default ChartCard;
