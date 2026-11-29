import React from 'react';
import {
  Box,
  Card,
  CardContent,
  Typography,
  Button,
  IconButton,
  LinearProgress,
  alpha,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import MoreVertIcon from '@mui/icons-material/MoreVert';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import TrendingDownIcon from '@mui/icons-material/TrendingDown';
import { formatAmount } from '../../utils';
import { getFundProgress } from './savingsHelpers';

const FundCard = ({
  fund,
  color,
  onOpen,
  onAdd,
  onWithdraw,
  onMenu,
  keyboardFocused = false,
}) => {
  const theme = useTheme();
  const pct = getFundProgress(fund);
  const focusRing = {
    outline: `2px solid ${alpha(color, 0.8)}`,
    outlineOffset: 2,
  };

  return (
    <Card
      elevation={0}
      onClick={onOpen}
      role="button"
      tabIndex={0}
      aria-label={`Abrir fondo ${fund.name}`}
      data-fund-card={fund.id}
      onKeyDown={(event) => {
        // Enter/Espacio abren el fondo solo cuando el foco está en la card.
        // Los botones internos (agregar, retirar, menú) manejan sus teclas.
        if (event.target !== event.currentTarget) return;
        if (event.key !== 'Enter' && event.key !== ' ' && event.key !== 'Spacebar') return;
        event.preventDefault();
        onOpen?.();
      }}
      sx={{
        height: '100%',
        borderRadius: 3,
        border: `1px solid ${alpha(color, 0.15)}`,
        bgcolor: alpha(color, 0.04),
        overflow: 'hidden',
        cursor: 'pointer',
        '&:hover': { bgcolor: alpha(color, 0.08) },
        '&:focus-visible': focusRing,
        ...(keyboardFocused && focusRing),
      }}
    >
      <CardContent sx={{ p: 2.5, '&:last-child': { pb: 2.5 } }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 0.5 }}>
          <Box sx={{ minWidth: 0 }}>
            <Typography variant="body1" sx={{ fontWeight: 700 }} noWrap>
              {fund.name}
            </Typography>
            {fund.description ? (
              <Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block' }}>
                {fund.description}
              </Typography>
            ) : null}
          </Box>
          <IconButton
            size="small"
            onClick={(e) => { e.stopPropagation(); onMenu(e); }}
            sx={{ color: 'text.secondary', flexShrink: 0, width: 40, height: 40, mt: -0.5, mr: -0.5 }}
          >
            <MoreVertIcon sx={{ fontSize: 18 }} />
          </IconButton>
        </Box>

        <Typography variant="h4" sx={{ fontWeight: 800, letterSpacing: -1, my: 0.5, color }}>
          {formatAmount(fund.balance || 0)}
        </Typography>

        {fund.target > 0 && (
          <Box sx={{ mb: 1.5 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.25 }}>
              <Typography variant="caption" color="text.secondary">{Math.round(pct)}%</Typography>
              <Typography variant="caption" color="text.secondary">{formatAmount(fund.target)}</Typography>
            </Box>
            <LinearProgress
              variant="determinate"
              value={pct}
              sx={{
                height: 6,
                borderRadius: 999,
                bgcolor: alpha(color, 0.12),
                '& .MuiLinearProgress-bar': { bgcolor: color },
              }}
            />
          </Box>
        )}

        <Box sx={{ display: 'flex', gap: 1, mt: fund.target > 0 ? 0 : 1.5 }}>
          <Button
            size="small"
            variant="contained"
            startIcon={<TrendingUpIcon />}
            onClick={(e) => { e.stopPropagation(); onAdd(); }}
            sx={{ flex: 1, minHeight: 44, borderRadius: 2, textTransform: 'none', fontWeight: 600, bgcolor: theme.palette.success.main, '&:hover': { bgcolor: theme.palette.success.dark } }}
          >
            Agregar
          </Button>
          <Button
            size="small"
            variant="contained"
            startIcon={<TrendingDownIcon />}
            disabled={(fund.balance || 0) <= 0}
            onClick={(e) => { e.stopPropagation(); onWithdraw(); }}
            sx={{ flex: 1, minHeight: 44, borderRadius: 2, textTransform: 'none', fontWeight: 600, bgcolor: theme.palette.error.main, '&:hover': { bgcolor: theme.palette.error.dark } }}
          >
            Retirar
          </Button>
        </Box>
      </CardContent>
    </Card>
  );
};

export default FundCard;
