import React, { useEffect, useRef, useState } from 'react';
import { Box, Typography, Button, alpha } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { formatNumber } from '../../utils';
import { DashedAddCard, AnimatedGroup, AnimatedItem, AnimatedValue } from '../../design-system';
import TarjetaVisualCard from './TarjetaVisualCard';
import PendingPaymentsPanel from './PendingPaymentsPanel';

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
  pendingPayments = [],
  keyboardNav = false,
  initialFocusCardId = null,
}) => {
  const theme = useTheme();
  const groupRef = useRef(null);
  const initialFocusDoneRef = useRef(false);
  const [focusedCardId, setFocusedCardId] = useState(null);

  const hasInitialCard = cards.some((card) => card.id === initialFocusCardId);
  const focusTargetId = hasInitialCard ? initialFocusCardId : (cards[0]?.id || null);

  // Foco por teclado: arranca en la tarjeta de origen (al volver del detalle)
  // o en la primera. Igual que en /ahorros, se espera un frame porque el
  // Layout enfoca el Drawer después de los efectos de la página.
  useEffect(() => {
    if (!keyboardNav || initialFocusDoneRef.current || !focusTargetId) return undefined;

    const focusInitialCard = () => {
      if (initialFocusDoneRef.current) return;
      const active = document.activeElement;
      const focusInDrawer = active?.closest?.('[data-drawer-module]');
      if (active && active !== document.body && !focusInDrawer) {
        initialFocusDoneRef.current = true;
        return;
      }
      const target = Array.from(groupRef.current?.querySelectorAll('[data-credit-card]') || [])
        .find((el) => el.dataset.creditCard === focusTargetId);
      if (!target) return;
      initialFocusDoneRef.current = true;
      setFocusedCardId(focusTargetId);
      target.focus();
    };

    const frame = window.requestAnimationFrame(focusInitialCard);
    return () => window.cancelAnimationFrame(frame);
  }, [keyboardNav, focusTargetId]);

  // Arriba/abajo recorren las tarjetas en el orden del listado. Enter abre el
  // detalle (lo maneja TarjetaVisualCard).
  const handleKeyDown = (event) => {
    if (!keyboardNav) return;
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    const current = event.target?.closest?.('[data-credit-card]');
    if (!current) return;

    const items = Array.from(event.currentTarget.querySelectorAll('[data-credit-card]'));
    const index = items.indexOf(current);
    if (index === -1) return;

    const next = items[index + (event.key === 'ArrowDown' ? 1 : -1)];
    if (!next) return;

    event.preventDefault();
    setFocusedCardId(next.dataset.creditCard);
    next.focus();
  };

  const handleBlur = (event) => {
    if (event.currentTarget.contains(event.relatedTarget)) return;
    setFocusedCardId(null);
  };

  return (
    <AnimatedGroup
      ref={groupRef}
      onKeyDown={keyboardNav ? handleKeyDown : undefined}
      onBlur={keyboardNav ? handleBlur : undefined}
      onPointerDownCapture={keyboardNav ? () => setFocusedCardId(null) : undefined}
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
            py: { xs: 2.25, md: 3 },
            px: 2,
            borderRadius: 2,
            border: `1px solid ${alpha(theme.palette.warning.main, 0.25)}`,
            bgcolor: alpha(theme.palette.warning.main, 0.06),
            transition: '0.12s',
            '&:hover': { bgcolor: alpha(theme.palette.warning.main, 0.12) },
          }}>
            <Typography variant="caption" sx={{ fontWeight: 700, letterSpacing: 1, color: 'text.secondary', display: 'block', mb: 0.75, fontSize: { xs: 11, md: 12 } }}>
              TOTAL DEL PERÍODO
            </Typography>
            <Typography variant="h4" sx={{ fontWeight: 800, color: theme.palette.warning.main, letterSpacing: -1, fontSize: { xs: '2rem', md: '2.125rem' } }}>
              <AnimatedValue value={`$ ${formatNumber(displayTotal)}`} align="center" />
            </Typography>
            {showPaymentButton ? (
              <Button
                onClick={onOpenPayment}
                variant="contained"
                sx={{
                  mt: 1.5,
                  minHeight: 44,
                  borderRadius: 999,
                  textTransform: 'none',
                  fontWeight: 700,
                  px: 3,
                  bgcolor: theme.palette.warning.main,
                  color: theme.palette.warning.contrastText,
                  '&:hover': { bgcolor: theme.palette.warning.dark },
                }}
              >
                Pagar
              </Button>
            ) : (
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.75, fontSize: 11.5 }}>
                {cards.length > 0 && cards.every((c) => isCardPaid(c.id)) ? 'Pagado' : 'Sin pagos pendientes'}
              </Typography>
            )}
          </Box>
        </AnimatedItem>
      )}

      {/* Cards */}
      {pendingPayments.length > 0 && (
        <AnimatedItem sx={grid ? { gridColumn: '1 / -1' } : undefined}>
          <PendingPaymentsPanel payments={pendingPayments} />
        </AnimatedItem>
      )}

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
                keyboardFocusable={keyboardNav}
                keyboardFocused={focusedCardId === card.id}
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
