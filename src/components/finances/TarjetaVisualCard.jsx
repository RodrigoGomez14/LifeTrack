import React from 'react';
import { Box, Typography, Chip, Divider, Button, alpha } from '@mui/material';
import { formatNumber } from '../../utils';
import {
  getCardType,
  getCardGradient,
  getCardLabel,
  getShortClosingDate,
  getShortDueDate,
} from './creditCardsHelpers';

const actionSx = {
  flex: 1,
  minWidth: 0,
  textTransform: 'none',
  fontWeight: 700,
  fontSize: '0.75rem',
  py: 0.5,
  px: 1,
  borderRadius: 2,
  color: '#fff',
  bgcolor: alpha('#fff', 0.14),
  border: `1px solid ${alpha('#fff', 0.25)}`,
  '&:hover': { bgcolor: alpha('#fff', 0.22) },
};

const TarjetaVisualCard = ({
  card,
  total,
  nativeUSD,
  paid,
  dates,
  selectedYear,
  selectedMonth,
  onClick,
  selectable = false,
  selected = false,
  dimmed = false,
  onOpenDetail,
  statement,
  onOpenStatement,
  onUploadStatement,
}) => {
  const today = new Date();
  const todayDay = today.getDate();

  const prevMonth = today.getMonth() === 0 ? 12 : today.getMonth();
  const prevYear = today.getMonth() === 0 ? today.getFullYear() - 1 : today.getFullYear();
  const isCurrentOrPrevMonth =
    (selectedYear === today.getFullYear() && selectedMonth === today.getMonth() + 1) ||
    (selectedYear === prevYear && selectedMonth === prevMonth);

  const cardTypeKey = getCardType(card.cardType || card.name);
  const gradient = getCardGradient(cardTypeKey);
  const label = getCardLabel(cardTypeKey);

  const isPending = total > 0 && !paid && dates && todayDay >= dates.closingDay && isCurrentOrPrevMonth;
  const isInactive = total === 0 && !paid;

  const shortClosing = getShortClosingDate(dates, selectedYear, selectedMonth);
  const shortDue = getShortDueDate(dates, selectedYear, selectedMonth);

  return (
    <Box
      onClick={onClick}
      sx={{
        width: '100%',
        height: '100%',
        borderRadius: 3,
        background: gradient,
        p: 2.5,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        cursor: 'pointer',
        opacity: dimmed ? 0.55 : 1,
        boxShadow: selected
          ? '0 0 0 3px #fff, 0 8px 28px rgba(0,0,0,0.45)'
          : '0 4px 20px rgba(0,0,0,0.35)',
        transition: 'transform 0.2s, box-shadow 0.2s, opacity 0.2s',
        '&:hover': {
          transform: 'translateY(-2px)',
          boxShadow: selected
            ? '0 0 0 3px #fff, 0 8px 28px rgba(0,0,0,0.45)'
            : '0 8px 28px rgba(0,0,0,0.45)',
        },
        '&:active': { transform: 'scale(0.98)' },
      }}
    >
      {/* Top: amount + status + card type */}
      <Box>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <Box>
            <Typography variant="h5" sx={{ color: '#fff', fontWeight: 800, letterSpacing: -0.5, lineHeight: 1.2 }}>
              $ {formatNumber(total)}
            </Typography>
            <Typography variant="h6" sx={{ color: '#fff', fontWeight: 800, letterSpacing: -0.5, lineHeight: 1.2, mt: 0.5, mb: 0.5 }}>
              USD {formatNumber(nativeUSD, { abbreviate: false })}
            </Typography>
          </Box>
          <Box sx={{ display: 'flex', gap: 0.5, flexShrink: 0, ml: 1 }}>
            {isPending && (
              <Chip label="PENDIENTE" size="small"
                sx={{ bgcolor: 'warning.main', color: '#fff', fontWeight: 700, fontSize: 10, height: 22, letterSpacing: 0.3 }} />
            )}
            {paid && (
              <Chip label="PAGADA" size="small"
                sx={{ bgcolor: 'success.main', color: '#fff', fontWeight: 700, fontSize: 10, height: 22, letterSpacing: 0.3 }} />
            )}
            {isInactive && (
              <Chip label="SIN GASTOS" size="small"
                sx={{ bgcolor: alpha('#fff', 0.15), color: alpha('#fff', 0.7), fontWeight: 600, fontSize: 10, height: 22, letterSpacing: 0.3 }} />
            )}
          </Box>
        </Box>
        <Typography variant="body2" sx={{ color: alpha('#fff', 0.85), fontWeight: 700, letterSpacing: 3 }}>
          {label}
        </Typography>
      </Box>

      {/* Bottom: dates — siempre visible para altura uniforme */}
      <Box>
        <Divider sx={{ borderColor: alpha('#fff', 0.1), my: 1.5 }} />
        {!selectable && (
          <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr' }}>
            <Box sx={{ textAlign: 'center' }}>
              <Typography variant="caption" sx={{ color: alpha('#fff', 0.5), fontWeight: 600, letterSpacing: 0.5 }}>
                CIERRE
              </Typography>
              <Typography variant="body2" sx={{ color: '#fff', fontWeight: 700, mt: 0.25 }}>
                {dates?.isConfigured ? shortClosing : '−'}
              </Typography>
            </Box>
            <Box sx={{ textAlign: 'center', borderLeft: `1px solid ${alpha('#fff', 0.1)}` }}>
              <Typography variant="caption" sx={{ color: alpha('#fff', 0.5), fontWeight: 600, letterSpacing: 0.5 }}>
                VENCE
              </Typography>
              <Typography variant="body2" sx={{ color: '#fff', fontWeight: 700, mt: 0.25 }}>
                {dates?.isConfigured ? shortDue : '−'}
              </Typography>
            </Box>
          </Box>
        )}
        {selectable && (statement || onUploadStatement) && (
          <Box sx={{ display: 'flex', gap: 1, mt: 1.5 }}>
            {statement ? (
              <>
                <Button
                  size="small"
                  onClick={(e) => { e.stopPropagation(); onOpenStatement?.(); }}
                  sx={actionSx}
                >
                  Ver PDF
                </Button>
                <Button
                  size="small"
                  onClick={(e) => { e.stopPropagation(); onUploadStatement?.(); }}
                  sx={actionSx}
                >
                  Reemplazar
                </Button>
              </>
            ) : (
              <Button
                size="small"
                onClick={(e) => { e.stopPropagation(); onUploadStatement?.(); }}
                sx={actionSx}
              >
                Subir resumen
              </Button>
            )}
          </Box>
        )}
        {selectable && onOpenDetail && (
          <Typography
            variant="caption"
            onClick={(e) => { e.stopPropagation(); onOpenDetail(); }}
            sx={{
              display: 'block',
              textAlign: 'center',
              mt: 1.25,
              color: alpha('#fff', 0.7),
              cursor: 'pointer',
              '&:hover': { color: '#fff', textDecoration: 'underline' },
            }}
          >
            Ver detalle →
          </Typography>
        )}
      </Box>
    </Box>
  );
};

export default TarjetaVisualCard;
