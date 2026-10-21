import React from 'react';
import {
  Box,
  Paper,
  Typography,
  Divider,
  Button,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import CreditCardIcon from '@mui/icons-material/CreditCard';
import ReceiptLongOutlinedIcon from '@mui/icons-material/ReceiptLongOutlined';
import PaidOutlinedIcon from '@mui/icons-material/Paid';
import CategoryOutlinedIcon from '@mui/icons-material/CategoryOutlined';
import EventIcon from '@mui/icons-material/Event';
import PublicIcon from '@mui/icons-material/Public';
import PictureAsPdfIcon from '@mui/icons-material/PictureAsPdf';
import UploadFileIcon from '@mui/icons-material/UploadFile';

import {
  PageContainer,
  KpiTile,
  InsightRow,
  DistributionChart,
} from '../../design-system';
import { formatAmount } from '../../utils';
import { parseFlexibleDate } from './creditCardsHelpers';
import { getCategoryColor } from './financesHelpers';
import CardSummaryCard from './CardSummaryCard';
import CardTransactionsList from './CardTransactionsList';

const MONTHS_SHORT = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

const formatShortDate = (date) => {
  if (!date || isNaN(date.getTime())) return '—';
  return `${date.getDate()} ${MONTHS_SHORT[date.getMonth()]}`;
};

const CreditCardDetailDesktop = ({
  cardTotal,
  cardTotalNativeUSD,
  transactions,
  cardGradient,
  cardLabel,
  datesConfigured,
  shortClosingLabel,
  shortDueLabel,
  onMenu,
  onOpenDates,
  hasPDF,
  statement,
  onOpenPDF,
  showUploadCard,
  onUpload,
}) => {
  const theme = useTheme();

  const categoryTotals = {};
  transactions.forEach((tx) => {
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
  const rest = sortedCategories.slice(5).reduce((sum, [, value]) => sum + value, 0);
  if (rest > 0) {
    categories.push({ id: 'otras', name: 'Otras', value: rest, color: theme.palette.grey[600] });
  }

  const topCategory = sortedCategories[0];
  const biggest = transactions.reduce(
    (max, tx) => ((tx.amount || 0) > (max?.amount || 0) ? tx : max),
    null
  );

  const dayTotals = {};
  transactions.forEach((tx) => {
    const date = parseFlexibleDate(tx.date);
    if (!date || isNaN(date.getTime())) return;
    const key = date.toDateString();
    if (!dayTotals[key]) dayTotals[key] = { date, total: 0 };
    dayTotals[key].total += tx.amount || 0;
  });
  const topDay = Object.values(dayTotals).sort((a, b) => b.total - a.total)[0];

  const usdTransactions = transactions.filter((tx) => tx.currency === 'USD');
  const usdTotal = usdTransactions.reduce((sum, tx) => sum + (tx.amountUSD || 0), 0);

  return (
    <PageContainer wide>
      {/* KPIs del período */}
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
          accent={theme.palette.error.main}
          label="SALDO DEL PERÍODO"
          value={formatAmount(cardTotal)}
          sub={`= ${formatAmount(cardTotalNativeUSD, true)}`}
          icon={<CreditCardIcon sx={{ fontSize: 16, color: theme.palette.error.main }} />}
        />
        <KpiTile
          icon={<ReceiptLongOutlinedIcon sx={{ fontSize: 16, color: 'text.secondary' }} />}
          label="MOVIMIENTOS"
          value={transactions.length}
          sub={`${sortedCategories.length} ${sortedCategories.length === 1 ? 'categoría' : 'categorías'}`}
        />
        <KpiTile
          icon={<PaidOutlinedIcon sx={{ fontSize: 16, color: 'text.secondary' }} />}
          label="MAYOR GASTO"
          value={biggest ? formatAmount(biggest.amount || 0) : '—'}
          sub={biggest ? (biggest.description || biggest.category || 'Sin detalle') : 'Sin movimientos'}
        />
        <KpiTile
          icon={<CategoryOutlinedIcon sx={{ fontSize: 16, color: 'text.secondary' }} />}
          label="CATEGORÍA PRINCIPAL"
          value={topCategory ? formatAmount(topCategory[1]) : '—'}
          sub={topCategory
            ? `${topCategory[0]} · ${totalCategories > 0 ? Math.round((topCategory[1] / totalCategories) * 100) : 0}%`
            : 'Sin consumos'}
        />
      </Box>

      {/* Movimientos + análisis */}
      <Box
        sx={{
          display: 'grid',
          alignItems: 'start',
          gap: 2,
          gridTemplateColumns: { md: '1fr', lg: 'minmax(0, 1.6fr) minmax(300px, 1fr)' },
        }}
      >
        <Box sx={{ order: { md: 2, lg: 1 } }}>
          {hasPDF && (
            <Button
              fullWidth
              variant="outlined"
              startIcon={<PictureAsPdfIcon />}
              onClick={onOpenPDF}
              sx={{ mb: 2, borderRadius: 2, textTransform: 'none', fontWeight: 600, justifyContent: 'flex-start' }}
            >
              {statement?.fileName || 'Ver resumen PDF'}
            </Button>
          )}

          {showUploadCard && (
            <Button
              fullWidth
              variant="outlined"
              startIcon={<UploadFileIcon />}
              onClick={onUpload}
              sx={{ mb: 2, borderRadius: 2, textTransform: 'none', fontWeight: 600, justifyContent: 'flex-start' }}
            >
              Subir resumen PDF
            </Button>
          )}

          {transactions.length > 0 && (
            <Typography variant="caption" sx={{ fontWeight: 700, letterSpacing: 1, color: 'text.secondary', mb: 1.5, display: 'block' }}>
              MOVIMIENTOS DEL PERÍODO
            </Typography>
          )}

          {transactions.length === 0 ? (
            <Paper variant="outlined" sx={{ borderRadius: 3, p: 4, textAlign: 'center' }}>
              <CreditCardIcon sx={{ fontSize: 44, color: 'text.disabled', mb: 1.5 }} />
              <Typography variant="body2" color="text.secondary">
                Sin movimientos en este período
              </Typography>
            </Paper>
          ) : (
            <CardTransactionsList transactions={transactions} />
          )}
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
          <Box sx={{ maxWidth: { md: 420, lg: 'none' }, mx: { md: 'auto', lg: 0 }, width: '100%' }}>
            <CardSummaryCard
              cardTotal={cardTotal}
              cardTotalNativeUSD={cardTotalNativeUSD}
              cardGradient={cardGradient}
              cardLabel={cardLabel}
              datesConfigured={datesConfigured}
              shortClosingLabel={shortClosingLabel}
              shortDueLabel={shortDueLabel}
              onMenu={onMenu}
              onOpenDates={onOpenDates}
            />
          </Box>

          <DistributionChart
            items={categories}
            caption="CATEGORÍAS"
            title="Gasto por categoría"
            centerLabel="Total"
            emptyLabel="Sin consumos en este período."
          />

          <Paper variant="outlined" sx={{ borderRadius: 3, p: 2.5 }}>
            <Typography variant="caption" sx={{ fontWeight: 700, letterSpacing: 1, color: 'text.secondary' }}>
              INSIGHTS
            </Typography>
            <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
              Lo que conviene mirar
            </Typography>
            <Divider sx={{ my: 1.5 }} />

            <InsightRow
              accent={theme.palette.error.main}
              icon={<EventIcon sx={{ fontSize: 18 }} />}
              label="DÍA DE MAYOR GASTO"
              value={topDay ? formatAmount(topDay.total) : '—'}
              sub={topDay ? formatShortDate(topDay.date) : 'Sin movimientos'}
            />

            <Divider />

            <InsightRow
              accent={theme.palette.error.main}
              icon={<PublicIcon sx={{ fontSize: 18 }} />}
              label="CONSUMO EN USD"
              value={formatAmount(usdTotal, true)}
              sub={usdTransactions.length > 0
                ? `${usdTransactions.length} ${usdTransactions.length === 1 ? 'movimiento' : 'movimientos'}`
                : 'Sin consumos en USD'}
            />

            <Divider />

            <InsightRow
              accent={theme.palette.error.main}
              icon={<CreditCardIcon sx={{ fontSize: 18 }} />}
              label="PRÓXIMO VENCIMIENTO"
              value={shortDueLabel || '—'}
              sub={`Cierre ${shortClosingLabel || '—'}`}
            />
          </Paper>
        </Box>
      </Box>
    </PageContainer>
  );
};

export default CreditCardDetailDesktop;
