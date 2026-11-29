import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box,
  Paper,
  Typography,
  Button,
  alpha,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import CreditCardIcon from '@mui/icons-material/CreditCard';
import ReceiptLongOutlinedIcon from '@mui/icons-material/ReceiptLongOutlined';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import EventIcon from '@mui/icons-material/Event';
import { paths } from '../../navigation/paths';
import { useStore } from '../../store';

import {
  PageContainer,
  KpiTile,
  DashedAddCard,
  DistributionChart,
  AnimatedValue,
} from '../../design-system';
import { APPBAR_SPACE, MONTH_NAV_SPACE } from '../../design-system/layoutTokens';
import { formatAmount } from '../../utils';
import { getCategoryColor } from './financesHelpers';
import { getDaysUntilDate, getPaymentTotal } from './creditCardsHelpers';
import TarjetasListView from './TarjetasListView';
import CardTransactionsList from './CardTransactionsList';
import PendingPaymentsPanel from './PendingPaymentsPanel';
import CreditCardPaymentsChart from './CreditCardPaymentsChart';
import { openStatementPdf } from './statementUtils';

const CreditCardsDesktop = ({
  data,
  userData,
  selectedYear,
  selectedMonth,
  onCardClick,
  onAddCard,
  onOpenPayment,
  pendingPayments = [],
  initialFocusCardId = null,
}) => {
  const theme = useTheme();
  const navigate = useNavigate();
  const dollarRate = useStore((s) => s.dollarRate);
  const accent = theme.palette.warning.main;
  const [selectedCardId, setSelectedCardId] = useState(null);

  if (!data) {
    return (
      <PageContainer wide>
        <Paper variant="outlined" sx={{ borderRadius: 3, p: 4, textAlign: 'center' }}>
          <Typography variant="h6" sx={{ fontWeight: 700 }}>
            No tenés tarjetas de crédito
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, mb: 3 }}>
            Agregá una para ver el resumen del período.
          </Typography>
          <Box sx={{ maxWidth: 360, mx: 'auto' }}>
            <DashedAddCard label="Agregar tarjeta" desc="Registrá tu primera tarjeta" onClick={onAddCard} />
          </Box>
        </Paper>
      </PageContainer>
    );
  }

  const {
    cards: dataCards,
    cardSummaryDates,
    cardTransactions = {},
    getCardTotal,
    getCardTotalNativeUSD,
    isCardPaid,
    showPaymentButton,
  } = data;

  const cardTotals = dataCards.map((card) => ({
    card,
    total: getCardTotal(card.id),
    nativeUSD: getCardTotalNativeUSD(card.id),
    paid: isCardPaid(card.id),
    dates: cardSummaryDates[card.id],
  }));

  const selectedCardTotals = selectedCardId
    ? cardTotals.filter((item) => item.card.id === selectedCardId)
    : cardTotals;

  const selectedTotal = selectedCardTotals.reduce((sum, item) => sum + item.total, 0);
  const totalUSD = selectedCardTotals.reduce((sum, item) => sum + item.nativeUSD, 0);

  // Total definitivo: pesos + dólares convertidos al TC del día (orientativo).
  const dollarRateVenta = Number(dollarRate?.venta) || 0;
  const hasDollarRate = dollarRateVenta > 0;
  const consolidatedTotal = selectedTotal + totalUSD * dollarRateVenta;

  const yearMonth = `${selectedYear}-${String(selectedMonth).padStart(2, '0')}`;

  const statementsByCard = {};
  dataCards.forEach((card) => {
    statementsByCard[card.id] = userData?.creditCards?.[card.id]?.statements?.[yearMonth];
  });

  const paymentRecord = userData?.creditCardPayments?.[yearMonth];
  // El KPI siempre muestra el total real del pago (suma de cuotas), incluso si
  // hay una tarjeta seleccionada. cardDetails nunca se usa como total.
  const paidAmount = getPaymentTotal(paymentRecord);

  const dateSource = (
    selectedCardTotals.find((item) => item.dates?.isConfigured)
    || selectedCardTotals[0]
    || cardTotals[0]
  )?.dates;
  const closingLabel = dateSource?.isConfigured ? dateSource.closingLabelShort : null;
  const dueLabel = dateSource?.isConfigured ? dateSource.dueLabelShort : null;
  const closingInfo = getDaysUntilDate(dateSource?.closingDate);
  const dueInfo = getDaysUntilDate(dateSource?.dueDate);
  // El cierre ya pasado es informativo; solo se resalta si está por llegar.
  const closingDaysColor = closingInfo.days == null || closingInfo.days < 0 || closingInfo.days > 3
    ? 'text.secondary'
    : theme.palette.warning.main;
  const dueDaysColor = dueInfo.days == null
    ? 'text.secondary'
    : dueInfo.days < 0
      ? theme.palette.error.main
      : dueInfo.days <= 3
        ? theme.palette.warning.main
        : 'text.secondary';

  const selectedTransactions = selectedCardTotals.flatMap(({ card }) =>
    (cardTransactions[card.id] || []).map((tx) => ({
      ...tx,
      _cardId: card.id,
      _cardName: card.name || 'Tarjeta',
    }))
  );

  const categoryTotals = {};
  selectedTransactions.forEach((tx) => {
    const category = tx.category || 'Sin categoría';
    categoryTotals[category] = (categoryTotals[category] || 0) + (tx.amount || 0);
  });
  const sortedCategories = Object.entries(categoryTotals).sort((a, b) => b[1] - a[1]);

  // Valor del KPI principal: cambia con el período y con la tarjeta filtrada.
  const heroValue = hasDollarRate
    ? formatAmount(consolidatedTotal)
    : `${formatAmount(selectedTotal)} + ${formatAmount(totalUSD, true)}`;

  const categories = sortedCategories.slice(0, 5).map(([name, value]) => ({
    id: name,
    name,
    value,
    color: getCategoryColor(name, theme, 'expenses'),
  }));
  const restCategories = sortedCategories.slice(5).reduce((sum, [, value]) => sum + value, 0);
  if (restCategories > 0) {
    categories.push({ id: 'otras', name: 'Otras', value: restCategories, color: theme.palette.grey[600] });
  }

  return (
    <PageContainer
      wide
      sx={{
        display: 'flex',
        flexDirection: 'column',
        height: { md: 'auto', lg: `calc(100dvh - ${APPBAR_SPACE.sm} - ${MONTH_NAV_SPACE})` },
        overflow: { md: 'visible', lg: 'hidden' },
        pb: { md: 8, lg: 2 },
      }}
    >
      {/* KPIs del período filtrado */}
      <Box
        sx={{
          flexShrink: 0,
          display: 'grid',
          gridTemplateColumns: { md: 'repeat(2, 1fr)', lg: '1.35fr 1fr 1fr 1fr' },
          gap: 2,
          mb: 3,
        }}
      >
        <KpiTile
          hero
          accent={accent}
          label="TOTAL DEL PERÍODO"
          value={<AnimatedValue value={heroValue} />}
          valueSx={hasDollarRate ? undefined : { fontSize: '1.5rem' }}
          sub={hasDollarRate ? (
            <Box
              component="span"
              sx={{
                fontSize: '0.95rem',
                fontWeight: 600,
                letterSpacing: 0.2,
                color: alpha(theme.palette.text.primary, 0.82),
              }}
            >
              <AnimatedValue value={formatAmount(selectedTotal)} />
              <Box component="span" sx={{ color: 'text.secondary', mx: 0.5 }}>+</Box>
              <AnimatedValue value={formatAmount(totalUSD, true)} />
            </Box>
          ) : undefined}
          icon={<CreditCardIcon sx={{ fontSize: 16, color: accent }} />}
        />
        <KpiTile
          icon={<ReceiptLongOutlinedIcon sx={{ fontSize: 16, color: 'text.secondary' }} />}
          label="MOVIMIENTOS"
          value={<AnimatedValue value={selectedTransactions.length} />}
        />
        <KpiTile
          icon={<EventIcon sx={{ fontSize: 16, color: 'text.secondary' }} />}
          label="FECHAS"
        >
          {!dueLabel && !closingLabel ? (
            <Typography variant="body2" color="text.secondary">
              Sin fechas configuradas
            </Typography>
          ) : (
            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: 'auto minmax(0, 1fr)',
                columnGap: 1,
                rowGap: 0.5,
                alignItems: 'baseline',
                minWidth: 0,
              }}
            >
              <Typography
                title="Cierre"
                sx={{
                  fontSize: '0.8rem',
                  fontWeight: 400,
                  letterSpacing: 0.4,
                  color: 'text.secondary',
                  lineHeight: 1.2,
                }}
              >
                C
              </Typography>
              <Box
                sx={{
                  display: 'inline-flex',
                  alignItems: 'baseline',
                  gap: 0.6,
                  minWidth: 0,
                  color: alpha(theme.palette.text.primary, 0.82),
                }}
              >
                <Typography sx={{ fontSize: '1.2rem', fontWeight: 700, lineHeight: 1.2 }} noWrap>
                  <AnimatedValue value={closingLabel || '—'} />
                </Typography>
                {closingLabel && closingInfo.label && (
                  <Box
                    component="span"
                    title={
                      closingInfo.days > 0
                        ? `Faltan ${closingInfo.days} días para el cierre`
                        : closingInfo.days === 0
                          ? 'Cierra hoy'
                          : `Cerró hace ${Math.abs(closingInfo.days)} días`
                    }
                    sx={{
                      fontSize: '0.8rem',
                      fontWeight: 800,
                      color: closingDaysColor,
                      fontVariantNumeric: 'tabular-nums',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    ({closingInfo.label})
                  </Box>
                )}
              </Box>

              <Typography
                title="Vencimiento"
                sx={{
                  fontSize: '0.8rem',
                  fontWeight: 400,
                  letterSpacing: 0.4,
                  color: 'text.secondary',
                  lineHeight: 1.2,
                }}
              >
                V
              </Typography>
              <Box
                sx={{
                  display: 'inline-flex',
                  alignItems: 'baseline',
                  gap: 0.6,
                  minWidth: 0,
                }}
              >
                <Typography sx={{ fontSize: '1.2rem', fontWeight: 700, lineHeight: 1.2 }} noWrap>
                  <AnimatedValue value={dueLabel || '—'} />
                </Typography>
                {dueLabel && dueInfo.label && (
                  <Box
                    component="span"
                    title={
                      dueInfo.days > 0
                        ? `Faltan ${dueInfo.days} días para el vencimiento`
                        : dueInfo.days === 0
                          ? 'Vence hoy'
                          : `Venció hace ${Math.abs(dueInfo.days)} días`
                    }
                    sx={{
                      fontSize: '0.8rem',
                      fontWeight: 800,
                      color: dueDaysColor,
                      fontVariantNumeric: 'tabular-nums',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    ({dueInfo.label})
                  </Box>
                )}
              </Box>
            </Box>
          )}
        </KpiTile>
        <KpiTile
          icon={<CheckCircleOutlineIcon sx={{ fontSize: 16, color: 'text.secondary' }} />}
          label="PAGADO"
          value={paidAmount > 0 ? <AnimatedValue value={formatAmount(paidAmount)} /> : undefined}
          valueColor={paidAmount > 0 ? theme.palette.success.main : undefined}
          action={paidAmount <= 0 ? (
            <Button
              size="small"
              variant="contained"
              color="warning"
              onClick={onOpenPayment}
              disabled={!showPaymentButton}
              sx={{
                alignSelf: 'center',
                minWidth: 140,
                borderRadius: 2,
                py: 0.75,
                px: 2,
                textTransform: 'none',
                fontWeight: 700,
                fontSize: '0.8rem',
                '&.Mui-disabled': {
                  bgcolor: alpha(accent, 0.12),
                  color: alpha(accent, 0.55),
                },
              }}
            >
              Pagar resumen
            </Button>
          ) : null}
        />
      </Box>

      {/* Tarjetas + movimientos | categorías a pantalla completa */}
      <Box
        sx={{
          flex: 1,
          minHeight: 0,
          display: 'grid',
          alignItems: { md: 'start', lg: 'stretch' },
          gap: 2,
          gridTemplateColumns: { md: '1fr', lg: 'minmax(0, 1.6fr) minmax(300px, 1fr)' },
        }}
      >
        <Box
          sx={{
            order: { md: 2, lg: 1 },
            minHeight: 0,
            overflowY: { md: 'visible', lg: 'auto' },
            // Aire a la izquierda para que el anillo de la primera card no
            // quede recortado por el scroll del contenedor.
            pl: { lg: 0.5 },
            pr: { lg: 0.5 },
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 1, mb: 1.5 }}>
            <Box>
              <Typography variant="caption" sx={{ fontWeight: 700, letterSpacing: 1, color: 'text.secondary' }}>
                TARJETAS
              </Typography>
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                {selectedCardId ? 'Filtrando por una tarjeta' : 'Seleccioná una tarjeta para filtrar el resumen'}
              </Typography>
            </Box>
            {selectedCardId && (
              <Button
                size="small"
                onClick={() => setSelectedCardId(null)}
                sx={{ textTransform: 'none', fontWeight: 600, flexShrink: 0 }}
              >
                Ver todas
              </Button>
            )}
          </Box>

          <TarjetasListView
            hideTotal
            grid
            selectable
            keyboardNav
            initialFocusCardId={initialFocusCardId}
            selectedCardId={selectedCardId}
            onSelectCard={(id) => setSelectedCardId((prev) => (prev === id ? null : id))}
            onOpenCardDetail={onCardClick}
            cards={dataCards}
            selectedYear={selectedYear}
            selectedMonth={selectedMonth}
            cardDates={cardSummaryDates}
            getCardTotal={getCardTotal}
            getCardTotalNativeUSD={getCardTotalNativeUSD}
            isCardPaid={isCardPaid}
            displayTotal={selectedTotal}
            onCardClick={onCardClick}
            onAddCard={onAddCard}
            statements={statementsByCard}
            onOpenStatement={(cardId) => openStatementPdf(statementsByCard[cardId])}
            onUploadStatement={(cardId) => navigate(paths.cardStatement(cardId, { mes: selectedMonth, anio: selectedYear, from: 'tarjetas' }))}
          />

          <Box sx={{ mt: 2.5 }}>
            <Typography variant="caption" sx={{ fontWeight: 700, letterSpacing: 1, color: 'text.secondary', mb: 1.5, display: 'block' }}>
              MOVIMIENTOS DEL PERÍODO
            </Typography>

            {selectedTransactions.length > 0 ? (
              <CardTransactionsList transactions={selectedTransactions} showCardName />
            ) : (
              <Paper variant="outlined" sx={{ borderRadius: 3, p: 4, textAlign: 'center' }}>
                <Typography variant="body2" color="text.secondary">
                  Sin movimientos en este período
                </Typography>
              </Paper>
            )}
          </Box>
        </Box>

        <Box
          sx={{
            order: { md: 1, lg: 2 },
            display: 'flex',
            flexDirection: 'column',
            gap: 1.5,
            minHeight: 0,
            alignSelf: { md: 'start', lg: 'stretch' },
            overflowY: { md: 'visible', lg: 'auto' },
            pr: { lg: 0.5 },
          }}
        >
          <CreditCardPaymentsChart
            userData={userData}
            selectedYear={selectedYear}
            selectedMonth={selectedMonth}
            height={210}
          />

          <DistributionChart
            items={categories}
            title={null}
            emptyLabel="Sin consumos en este período."
            height={210}
            variant="bars"
          />

          <PendingPaymentsPanel
            payments={selectedCardId
              ? pendingPayments.filter((p) => p.cardId === selectedCardId)
              : pendingPayments}
          />
        </Box>
      </Box>
    </PageContainer>
  );
};

export default CreditCardsDesktop;
