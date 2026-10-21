import React from 'react';
import {
  Box,
  Typography,
  IconButton,
  Divider,
  alpha,
} from '@mui/material';
import MoreVertIcon from '@mui/icons-material/MoreVert';
import { formatNumber } from '../../utils';

const CardSummaryCard = ({
  cardTotal,
  cardTotalNativeUSD,
  cardGradient,
  cardLabel,
  datesConfigured,
  shortClosingLabel,
  shortDueLabel,
  onMenu,
  onOpenDates,
}) => (
  <Box
    sx={{
      width: '100%',
      borderRadius: 3,
      background: cardGradient,
      p: 2.5,
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'space-between',
      boxShadow: '0 4px 20px rgba(0,0,0,0.35)',
    }}
  >
    {/* Top: amount + menu */}
    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
      <Box>
        <Typography variant="h5" sx={{ color: '#fff', fontWeight: 800, letterSpacing: -0.5, lineHeight: 1.2, mb: 0.25 }}>
          $ {formatNumber(cardTotal)}
        </Typography>
        <Typography variant="h6" sx={{ color: '#fff', fontWeight: 800, letterSpacing: -0.5, lineHeight: 1.2, mt: 0.5, mb: 0.5 }}>
          USD {formatNumber(cardTotalNativeUSD, { abbreviate: false })}
        </Typography>
        <Typography variant="body2" sx={{ color: alpha('#fff', 0.85), fontWeight: 700, letterSpacing: 3 }}>
          {cardLabel}
        </Typography>
      </Box>
      <IconButton
        size="small"
        onClick={onMenu}
        sx={{ color: alpha('#fff', 0.7), '&:hover': { bgcolor: alpha('#fff', 0.12) } }}
      >
        <MoreVertIcon fontSize="small" />
      </IconButton>
    </Box>

    {/* Bottom: dates — tocar abre el editor del período */}
    <Box
      onClick={onOpenDates}
      sx={{
        borderRadius: 2, py: 0.5, cursor: 'pointer', transition: '0.15s',
        '&:hover': { bgcolor: alpha('#fff', 0.06) },
      }}
    >
      <Divider sx={{ borderColor: alpha('#fff', 0.1), my: 1.5 }} />
      <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr' }}>
        <Box sx={{ textAlign: 'center' }}>
          <Typography variant="caption" sx={{ color: alpha('#fff', 0.5), fontWeight: 600, letterSpacing: 0.5 }}>
            CIERRE
          </Typography>
          <Typography variant="body2" sx={{ color: '#fff', fontWeight: 700, mt: 0.25 }}>
            {datesConfigured ? shortClosingLabel : '−'}
          </Typography>
        </Box>
        <Box sx={{ textAlign: 'center', borderLeft: `1px solid ${alpha('#fff', 0.1)}` }}>
          <Typography variant="caption" sx={{ color: alpha('#fff', 0.5), fontWeight: 600, letterSpacing: 0.5 }}>
            VENCE
          </Typography>
          <Typography variant="body2" sx={{ color: '#fff', fontWeight: 700, mt: 0.25 }}>
            {datesConfigured ? shortDueLabel : '−'}
          </Typography>
        </Box>
      </Box>
    </Box>
  </Box>
);

export default CardSummaryCard;
