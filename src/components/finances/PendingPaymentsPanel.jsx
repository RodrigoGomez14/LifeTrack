import React, { useState } from 'react';
import {
  Box,
  Paper,
  Typography,
  Divider,
  Button,
  Chip,
  alpha,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import EventIcon from '@mui/icons-material/Event';
import TrendingDownIcon from '@mui/icons-material/TrendingDown';
import { useUserDataSlices } from '../../hooks/useUserDataSlices';
import { impactPendingExpense } from '../../services/finances';
import { formatNumber, parseDate } from '../../utils';
import { formatPendingDate } from './creditCardsHelpers';

// Lista las cuotas de pago de tarjeta que aún no impactaron en ahorros.
// Se usa en /tarjetas para que el pago pendiente y su fecha estén a la vista.
const PendingPaymentsPanel = ({ payments = [], sx }) => {
  const theme = useTheme();
  const userData = useUserDataSlices('savings');
  const [paying, setPaying] = useState(null);

  if (!payments.length) return null;

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const handlePay = async (payment) => {
    if (!payment._key || paying) return;
    setPaying(payment._key);
    try {
      const currency = payment.currency === 'USD' ? 'USD' : 'ARS';
      const currentBalance = currency === 'USD'
        ? (userData?.savings?.amountUSD || 0)
        : (userData?.savings?.amountARS || 0);
      await impactPendingExpense({ tx: payment, currentBalance });
    } catch (err) {
      window.alert(err?.message || 'No se pudo registrar el pago. Reintentá.');
    }
    setPaying(null);
  };

  return (
    <Paper
      variant="outlined"
      sx={{
        borderRadius: 3,
        p: 2.5,
        borderColor: alpha(theme.palette.warning.main, 0.3),
        bgcolor: alpha(theme.palette.warning.main, 0.04),
        ...sx,
      }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        <EventIcon sx={{ fontSize: 18, color: theme.palette.warning.main }} />
        <Box>
          <Typography variant="caption" sx={{ fontWeight: 700, letterSpacing: 1, color: 'text.secondary' }}>
            PAGOS PENDIENTES
          </Typography>
          <Typography variant="subtitle1" sx={{ fontWeight: 700, lineHeight: 1.2 }}>
            Cuotas por pagar
          </Typography>
        </Box>
      </Box>
      <Divider sx={{ my: 1.5 }} />

      {payments.map((payment) => {
        const date = parseDate(payment.date);
        const isOverdue = !!date && date.getTime() < today.getTime();
        const isAvailable = !!date && date.getTime() <= today.getTime();
        return (
          <Box
            key={payment._key}
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 1,
              py: 1,
              '& + &': { borderTop: `1px solid ${alpha(theme.palette.warning.main, 0.12)}` },
            }}
          >
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography variant="body2" sx={{ fontWeight: 600 }} noWrap>
                {payment.cardName || payment.description || 'Pago de tarjeta'}
              </Typography>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, flexWrap: 'wrap', mt: 0.25 }}>
                <Typography variant="caption" color="text.secondary" noWrap>
                  {payment.cardName ? `${payment.description} · ` : ''}
                  {formatPendingDate(payment.date)}
                </Typography>
                {isOverdue && (
                  <Chip
                    label="VENCIDA"
                    size="small"
                    sx={{
                      height: 16,
                      fontSize: '0.6rem',
                      fontWeight: 700,
                      bgcolor: alpha(theme.palette.error.main, 0.12),
                      color: theme.palette.error.main,
                    }}
                  />
                )}
              </Box>
            </Box>
            <Typography variant="body2" sx={{ fontWeight: 700, color: theme.palette.warning.main, whiteSpace: 'nowrap' }}>
              $ {formatNumber(payment.amount || 0)}
            </Typography>
            {isAvailable ? (
              <Button
                size="small"
                variant="contained"
                onClick={() => handlePay(payment)}
                disabled={paying === payment._key}
                startIcon={<TrendingDownIcon fontSize="small" />}
                sx={{
                  textTransform: 'none',
                  fontWeight: 700,
                  borderRadius: 2,
                  flexShrink: 0,
                  minHeight: 44,
                  bgcolor: theme.palette.warning.main,
                  color: '#fff',
                  '&:hover': { bgcolor: theme.palette.warning.dark },
                }}
              >
                {paying === payment._key ? 'Pagando...' : 'Pagar'}
              </Button>
            ) : (
              <Chip
                label="Programado"
                size="small"
                sx={{
                  height: 22,
                  fontSize: '0.65rem',
                  fontWeight: 700,
                  flexShrink: 0,
                  bgcolor: alpha(theme.palette.warning.main, 0.12),
                  color: theme.palette.warning.main,
                }}
              />
            )}
          </Box>
        );
      })}
    </Paper>
  );
};

export default PendingPaymentsPanel;
