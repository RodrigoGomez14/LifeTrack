import React from 'react';
import {
  Box,
  Paper,
  Typography,
  Avatar,
  Divider,
  alpha,
} from '@mui/material';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';

/**
 * Card de módulo para el dashboard de Home.
 * `rows`: [{ label, value, color }]
 */
const ModuleCard = ({ title, icon, color = '#888', onClick, rows = [], footer }) => (
  <Paper
    variant="outlined"
    onClick={onClick}
    sx={{
      borderRadius: 3,
      p: 2.5,
      height: '100%',
      display: 'flex',
      flexDirection: 'column',
      cursor: onClick ? 'pointer' : 'default',
      transition: 'border-color 0.15s, background-color 0.15s',
      '&:hover': onClick
        ? { borderColor: alpha(color, 0.45), bgcolor: alpha(color, 0.03) }
        : {},
    }}
  >
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, mb: 1.5 }}>
      <Avatar sx={{ width: 34, height: 34, bgcolor: alpha(color, 0.12), color }}>
        {icon}
      </Avatar>
      <Typography variant="subtitle1" sx={{ fontWeight: 700, flex: 1 }} noWrap>
        {title}
      </Typography>
      {onClick && <ChevronRightIcon sx={{ color: 'text.disabled', fontSize: 20 }} />}
    </Box>

    <Divider sx={{ mb: 1.5 }} />

    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, flex: 1 }}>
      {rows.map((row) => (
        <Box key={row.label} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
          <Typography variant="body2" color="text.secondary" noWrap>
            {row.label}
          </Typography>
          <Typography variant="body2" sx={{ fontWeight: 700, color: row.color, whiteSpace: 'nowrap' }} noWrap>
            {row.value}
          </Typography>
        </Box>
      ))}
    </Box>

    {footer}
  </Paper>
);

export default ModuleCard;
