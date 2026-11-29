import { Box, Paper, Typography } from '@mui/material';

/** Card con caption + título para envolver gráficos. */
export const ChartCard = ({ caption, title, children, sx }) => (
  <Paper variant="outlined" sx={{ borderRadius: 3, overflow: 'hidden', flexShrink: 0, ...sx }}>
    {(caption || title) && (
      <Box sx={{ px: { xs: 2, md: 2.5 }, pt: { xs: 1.75, md: 2 }, pb: 0.5 }}>
        {caption && (
          <Typography
            variant="caption"
            sx={{ fontWeight: 700, letterSpacing: 1, color: 'text.secondary', fontSize: { xs: 11, md: 11 } }}
          >
            {caption}
          </Typography>
        )}
        <Typography
          variant="subtitle1"
          sx={{ fontWeight: 700, lineHeight: 1.2, fontSize: { xs: '0.95rem', md: '1rem' } }}
        >
          {title}
        </Typography>
      </Box>
    )}
    {children}
  </Paper>
);

export default ChartCard;
