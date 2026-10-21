import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box,
  Paper,
  Typography,
  Divider,
  Button,
  Chip,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import CreditCardIcon from '@mui/icons-material/CreditCard';
import ReceiptLongOutlinedIcon from '@mui/icons-material/ReceiptLongOutlined';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import EventAvailableIcon from '@mui/icons-material/EventAvailable';
import EventIcon from '@mui/icons-material/Event';
import CategoryOutlinedIcon from '@mui/icons-material/CategoryOutlined';
import PaidOutlinedIcon from '@mui/icons-material/Paid';

import {
  PageContainer,
  KpiTile,
  InsightRow,
  DashedAddCard,
  DistributionChart,
} from '../../design-system';
import { formatAmount } from '../../utils';
import { getShortClosingDate, getShortDueDate } from './creditCardsHelpers';
import { getCategoryColor } from './financesHelpers';
import TarjetasListView from './TarjetasListView';
import CardTransactionsList from './CardTransactionsList';
import { openStatementPdf } from './statementUtils';

const CreditCardsDesktop = ({
  data,
  userData,
  selectedYear,
  selectedMonth,
  onCardClick,
  onAddCard,
  onOpenPayment,
}) => {
  const theme = useTheme();
  const navigate = useNavigate();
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
  const paidCount = selectedCardTotals.filter((item) => item.paid).length;

  const yearMonth = `${selectedYear}-${String(selectedMonth).padStart(2, '0')}`;

  const statementsByCard = {};
  dataCards.forEach((card) => {
    statementsByCard[card.id] = userData?.creditCards?.[card.id]?.statements?.[yearMonth];
  });

  const paymentRecord = userData?.creditCardPayments?.[yearMonth];
  // Total exacto del wizard (/PagarTarjeta). Para pagos viejos sin `totalPaid`
  // se aproxima con el detalle por tarjeta guardado en ese mismo pago.
  const globalPaidAmount = paymentRecord
    ? (paymentRecord.totalPaid
        ?? paymentRecord.cardDetails?.reduce((sum, c) => sum + (c.amount || 0), 0)
        ?? 0)
    : 0;
  const paidAmount = selectedCardId
    ? (paymentRecord?.cardDetails?.find((c) => c.id === selectedCardId)?.amount || 0)
    : globalPaidAmount;
  const installments = paymentRecord?.installmentCount ?? paymentRecord?.numberOfPayments ?? 1;

  const dateSource = (
    selectedCardTotals.find((item) => item.dates?.isConfigured)
    || selectedCardTotals[0]
    || cardTotals[0]
  )?.dates;
  const closingLabel = dateSource?.isConfigured ? getShortClosingDate(dateSource, selectedYear, selectedMonth) : null;
  const dueLabel = dateSource?.isConfigured ? getShortDueDate(dateSource, selectedYear, selectedMonth) : null;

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
  const totalCategories = sortedCategories.reduce((sum, [, value]) => sum + value, 0);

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

  const topCategory = sortedCategories[0];
  const biggest = selectedTransactions.reduce(
    (max, tx) => ((tx.amount || 0) > (max?.amount || 0) ? tx : max),
    null
  );

  const withDates = selectedCardTotals.filter((item) => item.total > 0 && item.dates?.isConfigured);

  const nextDue = withDates
    .map((item) => {
      const dueYear = (selectedMonth === 12 && item.dates.dueMonth === 1)
        ? selectedYear + 1
        : selectedYear;
      return {
        ...item,
        sortDate: new Date(dueYear, item.dates.dueMonth - 1, item.dates.dueDay),
      };
    })
    .sort((a, b) => a.sortDate - b.sortDate)[0];

  const getStatus = (item) => {
    if (item.paid) return { label: 'PAGADA', color: 'success' };
    if (item.total > 0) return { label: 'PENDIENTE', color: 'warning' };
    return { label: 'SIN GASTOS', color: 'default' };
  };

  return (
    <PageContainer wide>
      {/* KPIs del período filtrado */}
      <Box
        sx={{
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
          value={formatAmount(selectedTotal)}
          sub={`= ${formatAmount(totalUSD, true)} · ${selectedCardTotals.length} ${selectedCardTotals.length === 1 ? 'tarjeta' : 'tarjetas'}`}
          icon={<CreditCardIcon sx={{ fontSize: 16, color: accent }} />}
          action={!selectedCardId && showPaymentButton ? (
            <Button
              size="small"
              variant="outlined"
              color="warning"
              onClick={onOpenPayment}
              sx={{
                mt: 1.25,
                alignSelf: 'flex-start',
                borderRadius: 2,
                textTransform: 'none',
                fontWeight: 700,
              }}
            >
              Pagar resumen
            </Button>
          ) : null}
        />
        <KpiTile
          icon={<ReceiptLongOutlinedIcon sx={{ fontSize: 16, color: 'text.secondary' }} />}
          label="MOVIMIENTOS"
          value={selectedTransactions.length}
          sub={`${selectedCardTotals.length} ${selectedCardTotals.length === 1 ? 'tarjeta' : 'tarjetas'}`}
        />
        <KpiTile
          icon={<EventIcon sx={{ fontSize: 16, color: 'text.secondary' }} />}
          label="CIERRE / VENCIMIENTO"
          value={closingLabel || '—'}
          sub={dueLabel ? `Vence ${dueLabel}` : 'Sin fechas configuradas'}
        />
        <KpiTile
          icon={<CheckCircleOutlineIcon sx={{ fontSize: 16, color: 'text.secondary' }} />}
          label="PAGADO"
          value={formatAmount(paidAmount)}
          valueColor={paidAmount > 0 ? theme.palette.success.main : undefined}
          sub={selectedCardId
            ? (paidAmount > 0 ? 'pagada' : 'sin pago')
            : (installments > 1 ? `${installments} cuotas` : `${paidCount} pagadas`)}
        />
      </Box>

      {/* Tarjetas + movimientos + análisis */}
      <Box
        sx={{
          display: 'grid',
          alignItems: 'start',
          gap: 2,
          gridTemplateColumns: { md: '1fr', lg: 'minmax(0, 1.6fr) minmax(300px, 1fr)' },
        }}
      >
        <Box sx={{ order: { md: 2, lg: 1 } }}>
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
            onUploadStatement={(cardId) => navigate(`/subirResumen/${cardId}?mes=${selectedMonth}&anio=${selectedYear}&from=tarjetas`)}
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
            gap: 2,
            alignSelf: 'start',
            position: { lg: 'sticky' },
            top: { lg: '80px' },
          }}
        >
          <DistributionChart
            items={categories}
            caption="CATEGORÍAS"
            title="Gasto por categoría"
            centerLabel="Total"
            emptyLabel="Sin consumos en este período."
          />

          <Paper variant="outlined" sx={{ borderRadius: 3, p: 2.5 }}>
            <Typography variant="caption" sx={{ fontWeight: 700, letterSpacing: 1, color: 'text.secondary' }}>
              CALENDARIO
            </Typography>
            <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
              Cierres y vencimientos
            </Typography>
            <Divider sx={{ my: 1.5 }} />

            {selectedCardTotals.length === 0 ? (
              <Typography variant="body2" color="text.secondary">
                Sin tarjetas cargadas.
              </Typography>
            ) : (
              selectedCardTotals.map((item) => {
                const status = getStatus(item);
                return (
                  <Box key={item.card.id} sx={{ display: 'flex', alignItems: 'center', gap: 1, py: 1 }}>
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Typography variant="body2" sx={{ fontWeight: 600 }} noWrap>
                        {item.card.name || 'Tarjeta'}
                      </Typography>
                      <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }} noWrap>
                        Cierre {item.dates?.isConfigured ? getShortClosingDate(item.dates, selectedYear, selectedMonth) : '—'}
                        {' · '}
                        Vence {item.dates?.isConfigured ? getShortDueDate(item.dates, selectedYear, selectedMonth) : '—'}
                      </Typography>
                    </Box>
                    <Chip
                      size="small"
                      label={status.label}
                      color={status.color}
                      variant="outlined"
                      sx={{ height: 22, fontSize: 10, fontWeight: 700, flexShrink: 0 }}
                    />
                  </Box>
                );
              })
            )}
          </Paper>

          <Paper variant="outlined" sx={{ borderRadius: 3, p: 2.5 }}>
            <Typography variant="caption" sx={{ fontWeight: 700, letterSpacing: 1, color: 'text.secondary' }}>
              INSIGHTS
            </Typography>
            <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
              Lo que conviene mirar
            </Typography>
            <Divider sx={{ my: 1.5 }} />

            <InsightRow
              accent={accent}
              icon={<CategoryOutlinedIcon sx={{ fontSize: 18 }} />}
              label="CATEGORÍA PRINCIPAL"
              value={topCategory ? formatAmount(topCategory[1]) : '—'}
              sub={topCategory
                ? `${topCategory[0]} · ${totalCategories > 0 ? Math.round((topCategory[1] / totalCategories) * 100) : 0}%`
                : 'Sin consumos'}
            />

            <Divider />

            <InsightRow
              accent={accent}
              icon={<PaidOutlinedIcon sx={{ fontSize: 18 }} />}
              label="MAYOR GASTO"
              value={biggest ? formatAmount(biggest.amount || 0) : '—'}
              sub={biggest
                ? `${biggest._cardName} · ${biggest.description || biggest.category || 'Sin detalle'}`
                : 'Sin movimientos'}
            />

            <Divider />

            <InsightRow
              accent={accent}
              icon={<EventAvailableIcon sx={{ fontSize: 18 }} />}
              label="PRÓXIMO VENCIMIENTO"
              value={nextDue ? getShortDueDate(nextDue.dates, selectedYear, selectedMonth) : '—'}
              sub={nextDue ? (nextDue.card.name || 'Tarjeta') : 'Sin fecha configurada'}
            />
          </Paper>
        </Box>
      </Box>
    </PageContainer>
  );
};

export default CreditCardsDesktop;
