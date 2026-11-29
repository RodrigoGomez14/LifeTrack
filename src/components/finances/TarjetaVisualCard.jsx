import React from 'react';
import { Box, Typography, Chip, Divider, Button, Tooltip, alpha } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { formatNumber } from '../../utils';
import {
  getCardType,
  getCardGradient,
  getCardLabel,
} from './creditCardsHelpers';
import { AnimatedValue } from '../../design-system';
import { selectableProps } from '../../utils/keyboard';

const actionSx = {
  width: '100%',
  minWidth: 0,
  textTransform: 'none',
  fontWeight: 700,
  fontSize: '0.8rem',
  letterSpacing: 0.2,
  py: 0.75,
  px: 1,
  borderRadius: 2,
  color: 'warning.contrastText',
  bgcolor: 'warning.main',
  '&:hover': { bgcolor: 'warning.dark' },
  '&.Mui-disabled': {
    color: alpha('#fff', 0.5),
    bgcolor: alpha('#fff', 0.12),
    border: `1px solid ${alpha('#fff', 0.18)}`,
  },
};

// Secundario: "Ver resumen" queda siempre en la UI, por eso va outlined con
// el mismo naranja de la acción principal pero sin relleno.
const secondaryActionSx = (theme) => ({
  width: '100%',
  minWidth: 0,
  textTransform: 'none',
  fontWeight: 700,
  fontSize: '0.8rem',
  letterSpacing: 0.2,
  py: 0.75,
  px: 1,
  borderRadius: 2,
  color: theme.palette.warning.main,
  borderColor: alpha(theme.palette.warning.main, 0.55),
  bgcolor: alpha(theme.palette.warning.main, 0.06),
  '&:hover': {
    borderColor: theme.palette.warning.main,
    bgcolor: alpha(theme.palette.warning.main, 0.16),
  },
});

const footerLinkSx = {
  color: alpha('#fff', 0.7),
  cursor: 'pointer',
  '&:hover': { color: '#fff', textDecoration: 'underline' },
};

const TarjetaVisualCard = ({
  card,
  total,
  nativeUSD,
  paid,
  dates,
  onClick,
  selectable = false,
  selected = false,
  dimmed = false,
  onOpenDetail,
  statement,
  onOpenStatement,
  onUploadStatement,
  keyboardFocusable = false,
  keyboardFocused = false,
}) => {
  const theme = useTheme();
  const cardTypeKey = getCardType(card.cardType || card.name);
  const gradient = getCardGradient(cardTypeKey);
  const label = getCardLabel(cardTypeKey);

  const isInactive = total === 0 && !paid;

  const shortClosing = dates?.closingLabelShort;

  // El resumen solo se puede subir desde el día de cierre del período.
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const closingDate = dates?.closingDate ? new Date(dates.closingDate) : null;
  const uploadLocked = Boolean(closingDate) && today < closingDate;
  const shortDue = dates?.dueLabelShort;

  return (
    <Box
      data-credit-card={card.id}
      {...(selectable
        ? {
            onClick,
            ...(keyboardFocusable && {
              role: 'button',
              tabIndex: 0,
              'aria-label': `Abrir tarjeta ${card.name || label}`,
              onKeyDown: (event) => {
                // Enter abre el detalle; Espacio mantiene el filtro por tarjeta.
                if (event.target !== event.currentTarget) return;
                if (event.key === 'Enter') {
                  event.preventDefault();
                  (onOpenDetail || onClick)?.();
                } else if (event.key === ' ' || event.key === 'Spacebar') {
                  event.preventDefault();
                  onClick?.();
                }
              },
            }),
          }
        : selectableProps({
            onActivate: onClick,
            label: `${card.name || label} · $ ${formatNumber(total)}`,
          }))}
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
        // El foco por teclado va como borde interior: un anillo externo podía
        // quedar recortado por el contenedor con scroll y se veía como si algo
        // del color del fondo tapara el lado izquierdo de la card.
        boxShadow: selected
          ? '0 0 0 3px #fff, 0 8px 28px rgba(0,0,0,0.45)'
          : keyboardFocused
            ? 'inset 0 0 0 2px #fff, 0 8px 28px rgba(0,0,0,0.45)'
            : '0 4px 20px rgba(0,0,0,0.35)',
        transition: 'transform 0.2s, box-shadow 0.2s, opacity 0.2s',
        '&:hover': {
          transform: 'translateY(-2px)',
          boxShadow: selected
            ? '0 0 0 3px #fff, 0 8px 28px rgba(0,0,0,0.45)'
            : keyboardFocused
              ? 'inset 0 0 0 2px #fff, 0 8px 28px rgba(0,0,0,0.45)'
              : '0 8px 28px rgba(0,0,0,0.45)',
        },
        '&:active': { transform: 'scale(0.98)' },
        '&:focus-visible': { outline: 'none' },
      }}
    >
      {/* Top: identidad de la tarjeta + amount + status */}
      <Box>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, mb: 1 }}>
          <Typography
            sx={{
              fontSize: 11.5,
              fontWeight: 800,
              letterSpacing: 0.6,
              color: alpha('#fff', 0.72),
              minWidth: 0,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {card.name || label}
          </Typography>
          {card.lastFourDigits && (
            <Typography sx={{ fontSize: 11, fontWeight: 600, color: alpha('#fff', 0.55), whiteSpace: 'nowrap' }}>
              •••• {card.lastFourDigits}
            </Typography>
          )}
        </Box>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <Box>
            <Typography variant="h5" sx={{ color: '#fff', fontWeight: 800, letterSpacing: -0.5, lineHeight: 1.2 }}>
              <AnimatedValue value={`$ ${formatNumber(total)}`} />
            </Typography>
            <Typography variant="h6" sx={{ color: '#fff', fontWeight: 800, letterSpacing: -0.5, lineHeight: 1.2, mt: 0.5, mb: 0.5 }}>
              <AnimatedValue value={`USD ${formatNumber(nativeUSD, { abbreviate: false })}`} />
            </Typography>
          </Box>
          <Box sx={{ display: 'flex', gap: 0.5, flexShrink: 0, ml: 1 }}>
            {isInactive && (
              <Chip label="SIN GASTOS" size="small"
                sx={{ bgcolor: alpha('#fff', 0.15), color: alpha('#fff', 0.7), fontWeight: 700, fontSize: 11, height: 24, letterSpacing: 0.3 }} />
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
                <AnimatedValue value={dates?.isConfigured ? shortClosing : '−'} align="center" />
              </Typography>
            </Box>
            <Box sx={{ textAlign: 'center', borderLeft: `1px solid ${alpha('#fff', 0.1)}` }}>
              <Typography variant="caption" sx={{ color: alpha('#fff', 0.5), fontWeight: 600, letterSpacing: 0.5 }}>
                VENCE
              </Typography>
              <Typography variant="body2" sx={{ color: '#fff', fontWeight: 700, mt: 0.25 }}>
                <AnimatedValue value={dates?.isConfigured ? shortDue : '−'} align="center" />
              </Typography>
            </Box>
          </Box>
        )}
        {selectable && (statement || onUploadStatement) && (
          <Box sx={{ mt: 1.5 }}>
            {statement ? (
              <Button
                size="small"
                variant="outlined"
                onClick={(e) => { e.stopPropagation(); onOpenStatement?.(); }}
                sx={secondaryActionSx(theme)}
              >
                Ver resumen
              </Button>
            ) : (
              <Tooltip
                title={uploadLocked
                  ? `Disponible desde el cierre${shortClosing ? ` (${shortClosing})` : ''}`
                  : ''}
                arrow
              >
                <Box
                  component="span"
                  onClick={(e) => e.stopPropagation()}
                  sx={{ display: 'block' }}
                >
                  <Button
                    size="small"
                    disabled={uploadLocked}
                    onClick={(e) => { e.stopPropagation(); onUploadStatement?.(); }}
                    sx={actionSx}
                  >
                    Subir resumen
                  </Button>
                </Box>
              </Tooltip>
            )}
          </Box>
        )}
        {selectable && onOpenDetail && (
          <Typography
            variant="caption"
            onClick={(e) => { e.stopPropagation(); onOpenDetail(); }}
            sx={{ ...footerLinkSx, display: 'block', textAlign: 'center', mt: 1.25 }}
          >
            Ver detalle →
          </Typography>
        )}
      </Box>
    </Box>
  );
};

export default TarjetaVisualCard;
