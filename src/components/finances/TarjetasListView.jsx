import React from 'react';
import { Box, Typography, Button, alpha } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { formatNumber } from '../../utils';
import { DashedAddCard, AnimatedGroup, AnimatedItem } from '../../design-system';
import TarjetaVisualCard from './TarjetaVisualCard';

const TarjetasListView = ({
  cards,
  selectedYear,
  selectedMonth,
  cardDates,
  getCardTotal,
  getCardTotalNativeUSD,
  isCardPaid,
  displayTotal,
  showPaymentButton = false,
  onCardClick,
  onAddCard,
  onOpenPayment,
  hideTotal = false,
  grid = false,
  selectable = false,
  selectedCardId,
  onSelectCard,
  onOpenCardDetail,
  statements,
  onOpenStatement,
  onUploadStatement,
}) => {
  const theme = useTheme();

  return (
    <AnimatedGroup
      sx={{
        display: grid ? 'grid' : 'flex',
        gridTemplateColumns: grid ? 'repeat(2, 1fr)' : undefined,
        flexDirection: grid ? undefined : 'column',
        gap: 1.5,
      }}
    >
      {/* Total global card — ghost style */}
      {!hideTotal && cards.length > 0 && (
        <AnimatedItem>
          <Box sx={{
            textAlign: 'center',
            py: 3,
            px: 2,
            borderRadius: 2,
            border: `1px solid ${alpha(theme.palette.warning.main, 0.25)}`,
            bgcolor: alpha(theme.palette.warning.main, 0.06),
            transition: '0.12s',
            '&:hover': { bgcolor: alpha(theme.palette.warning.main, 0.12) },
          }}>
            <Typography variant="caption" sx={{ fontWeight: 700, letterSpacing: 1, color: 'text.secondary', display: 'block', mb: 1 }}>
              TOTAL DEL PERÍODO
            </Typography>
            <Typography variant="h4" sx={{ fontWeight: 800, color: theme.palette.warning.main, letterSpacing: -1 }}>
              $ {formatNumber(displayTotal)}
            </Typography>
            {showPaymentButton && (
              <Button
                onClick={onOpenPayment}
                sx={{
                  mt: 1.5,
                  borderRadius: 2,
                  textTransform: 'none',
                  fontWeight: 700,
                  px: 3,
                  color: theme.palette.warning.main,
                  '&:hover': { bgcolor: alpha(theme.palette.warning.main, 0.12) },
                }}
              >
                Pagar
              </Button>
            )}
          </Box>
        </AnimatedItem>
      )}

      {/* Cards */}
      {cards.length === 0 ? (
        <Box sx={{ textAlign: 'center', py: 4, gridColumn: grid ? '1 / -1' : undefined }}>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
            No tenés tarjetas de crédito
          </Typography>
          <DashedAddCard label="Agregar tarjeta" desc="Registrá tu primera tarjeta" onClick={onAddCard} />
        </Box>
      ) : (
        <>
          {cards.map((card) => (
            <AnimatedItem key={card.id}>
              <TarjetaVisualCard
                card={card}
                total={getCardTotal(card.id)}
                nativeUSD={getCardTotalNativeUSD ? getCardTotalNativeUSD(card.id) : 0}
                paid={isCardPaid(card.id)}
                dates={cardDates[card.id]}
                selectedYear={selectedYear}
                selectedMonth={selectedMonth}
                onClick={selectable ? () => onSelectCard(card.id) : () => onCardClick(card.id)}
                selectable={selectable}
                selected={selectedCardId === card.id}
                dimmed={selectable && !!selectedCardId && selectedCardId !== card.id}
                onOpenDetail={selectable ? () => onOpenCardDetail(card.id) : undefined}
                statement={statements?.[card.id]}
                onOpenStatement={onOpenStatement ? () => onOpenStatement(card.id) : undefined}
                onUploadStatement={onUploadStatement ? () => onUploadStatement(card.id) : undefined}
              />
            </AnimatedItem>
          ))}

          {/* Add card ghost — al final del listado */}
          <AnimatedItem sx={grid ? { gridColumn: '1 / -1' } : undefined}>
            <Box sx={{ mt: 1.5 }}>
              <DashedAddCard label="Agregar tarjeta" onClick={onAddCard} />
            </Box>
          </AnimatedItem>
        </>
      )}
    </AnimatedGroup>
  );
};

export default TarjetasListView;
