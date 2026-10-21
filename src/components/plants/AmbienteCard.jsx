import React from 'react';
import {
  Box,
  Typography,
  Card,
  Avatar,
  IconButton,
  Chip,
  alpha,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import MeetingRoomOutlinedIcon from '@mui/icons-material/MeetingRoomOutlined';

const AmbienteCard = ({ ambiente, count, capacity, onEdit, onDelete }) => {
  const theme = useTheme();

  return (
    <Card elevation={0} sx={{ borderRadius: 3, border: `1px solid ${theme.palette.divider}`, height: '100%' }}>
      <Box sx={{ p: 2, display: 'flex', alignItems: 'center', gap: 1.5 }}>
        <Avatar
          sx={{
            width: 44,
            height: 44,
            bgcolor: alpha(theme.palette.primary.main, 0.12),
            color: theme.palette.primary.main,
          }}
        >
          <MeetingRoomOutlinedIcon fontSize="small" />
        </Avatar>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, minWidth: 0 }}>
            <Typography variant="body1" sx={{ fontWeight: 600 }} noWrap>
              Ambiente {ambiente.number}
            </Typography>
            {ambiente.rdwc && (
              <Chip
                label={ambiente.systemVolume ? `RDWC ${ambiente.systemVolume}L` : 'RDWC'}
                size="small"
                sx={{
                  height: 18,
                  fontSize: '0.6rem',
                  fontWeight: 700,
                  flexShrink: 0,
                  bgcolor: alpha(theme.palette.primary.main, 0.1),
                  color: 'primary.main',
                }}
              />
            )}
          </Box>
          <Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block' }}>
            {ambiente.dimensions ? `${ambiente.dimensions} · ` : ''}
            {count}/{capacity} planta{count === 1 ? '' : 's'}{count >= capacity ? ' · completo' : ''}
          </Typography>
        </Box>
        <IconButton
          size="small"
          onClick={() => onEdit(ambiente)}
          sx={{ color: 'text.secondary', '&:hover': { color: 'primary.main' } }}
        >
          <EditIcon fontSize="small" />
        </IconButton>
        <IconButton
          size="small"
          onClick={() => onDelete(ambiente)}
          sx={{ color: 'text.secondary', '&:hover': { color: 'error.main' } }}
        >
          <DeleteIcon fontSize="small" />
        </IconButton>
      </Box>
    </Card>
  );
};

export default AmbienteCard;
