import React, { useCallback, useEffect, useState, useMemo } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  Box, Typography, Card, alpha, Avatar,
  Snackbar, Alert, Menu, MenuItem,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { AnimatedGroup, AnimatedItem, PageContainer } from '../../design-system';
import CreditCardIcon from '@mui/icons-material/CreditCard';
import PictureAsPdfIcon from '@mui/icons-material/PictureAsPdf';
import UploadFileIcon from '@mui/icons-material/UploadFile';
import Layout from '../../components/layout/Layout';
import { isSafeInternalPath, paths, withQuery } from '../../navigation/paths';
import { backNavigationState } from '../../navigation/backNavigation';
import { isTypingTarget, isWizardOpen } from '../../utils/keyboard';
import { useTabKeyNavigation } from '../../hooks/useTabKeyNavigation';
import { useMonthYear } from '../../hooks/useMonthYear';
import { useUserDataSlices } from '../../hooks/useUserDataSlices';
import { getMonthName, parseDate, toISODate } from '../../utils';
import { removeCardWithTransactions, setCardDatesForMonth } from '../../services/finances';
import {
  getCardClosingDates, filterAndSortBillingPeriodTransactions,
  defaultClosingDateString, defaultDueDateString,
  getPeriodClosingDate, getCardType, getCardGradient, getCardLabel,
} from '../../components/finances/creditCardsHelpers';
import CreditCardDatesDialog from '../../components/finances/CreditCardDatesDialog';
import CardSummaryCard from '../../components/finances/CardSummaryCard';
import CardTransactionsList from '../../components/finances/CardTransactionsList';
import CreditCardDetailDesktop from '../../components/finances/CreditCardDetailDesktop';
import { openStatementPdf } from '../../components/finances/statementUtils';
import MonthNav from '../../components/shared/MonthNav';
import { useIsDesktop } from '../../hooks/useIsDesktop';

const DAYS_SHORT = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

const CreditCardDetail = () => {
  const theme = useTheme();
  const userData = useUserDataSlices('creditCards');
  const navigate = useNavigate();
  const { cardId } = useParams();
  const location = useLocation();
  const isDesktop = useIsDesktop();

  const {
    month: selectedMonth,
    year: selectedYear,
    setMonth: setSelectedMonth,
    setYear: setSelectedYear,
    setMonthYear,
  } = useMonthYear();
  const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });
  const [menuAnchor, setMenuAnchor] = useState(null);
  const [datesDialogOpen, setDatesDialogOpen] = useState(false);
  const [savingDates, setSavingDates] = useState(false);

  const card = useMemo(() => {
    if (!cardId || !userData?.creditCards?.[cardId]) return null;
    const c = userData.creditCards[cardId];
    if (c.name === undefined) return null;
    return { id: cardId, ...c };
  }, [userData, cardId]);

  const cardIds = useMemo(
    () => Object.keys(userData?.creditCards || {}).filter((id) => id !== 'transactions'),
    [userData]
  );
  const cardIndex = cardIds.indexOf(cardId);

  // Tab / Shift+Tab recorren las tarjetas con wrap-around, sin perder el mes
  // seleccionado. Mismo patrón que las plantas del mismo ambiente.
  const goToSiblingCard = useCallback((direction) => {
    // La página queda montada detrás de un wizard: Tab pertenece al wizard.
    if (location.pathname !== paths.card(cardId)) return false;
    if (cardIndex === -1 || cardIds.length < 2) return false;
    const nextIndex = (cardIndex + direction + cardIds.length) % cardIds.length;
    const nextId = cardIds[nextIndex];
    if (!nextId || nextId === cardId) return false;
    navigate(
      withQuery(paths.card(nextId), { mes: selectedMonth, anio: selectedYear }),
      { state: location.state }
    );
    return true;
  }, [
    cardId,
    cardIds,
    cardIndex,
    location.pathname,
    location.state,
    navigate,
    selectedMonth,
    selectedYear,
  ]);

  useTabKeyNavigation({
    enabled: isDesktop && cardIndex !== -1 && cardIds.length > 1,
    onTab: goToSiblingCard,
  });

  // Esc o la tecla de borrar vuelven a /tarjetas (o a `state.from` si se
  // entró desde la lista), conservando mes y año y devolviendo el foco a la
  // tarjeta desde la que se vuelve.
  const goBackToCards = useCallback(() => {
    const from = isSafeInternalPath(location.state?.from)
      ? location.state.from
      : withQuery(paths.cards, { mes: selectedMonth, anio: selectedYear });
    navigate(from, {
      state: { ...backNavigationState(), focusCardId: cardId },
    });
  }, [cardId, location.state, navigate, selectedMonth, selectedYear]);

  useEffect(() => {
    const onKeyDown = (event) => {
      if (!['Escape', 'Backspace', 'Delete'].includes(event.key) || event.defaultPrevented) return;
      if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
      // La página queda montada detrás de un wizard: el teclado pertenece al
      // wizard (Esc retrocede un paso y Delete/Backspace borran en sus campos).
      if (isWizardOpen()) return;
      if (location.pathname !== paths.card(cardId)) return;
      if (isTypingTarget(document.activeElement)) return;
      // Los overlays de la página manejan su propio Esc.
      if (document.activeElement?.closest?.(
        '.MuiPickersPopper-root, .MuiPopover-root, .MuiModal-root, .swal2-container, '
        + '[role="dialog"], [role="menu"], [role="listbox"]'
      )) return;

      event.preventDefault();
      goBackToCards();
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [cardId, goBackToCards, location.pathname]);

  const transactions = useMemo(() => {
    if (!card || !userData?.creditCards?.transactions?.[cardId]) return [];
    const { prevClosingDate, currentClosingDate } = getCardClosingDates(card, selectedYear, selectedMonth);
    return filterAndSortBillingPeriodTransactions(userData.creditCards.transactions[cardId], prevClosingDate, currentClosingDate);
  }, [userData, card, cardId, selectedYear, selectedMonth]);

  const cardTotal = useMemo(() => transactions.reduce((sum, t) => sum + t.amount, 0), [transactions]);
  const cardTotalNativeUSD = useMemo(() =>
    transactions.reduce((sum, t) => t.currency === 'USD' ? sum + (t.amountUSD || 0) : sum, 0),
    [transactions]
  );

  const monthKey = `${selectedYear}-${String(selectedMonth).padStart(2, '0')}`;

  const getCardDates = () => {
    if (!card) return null;
    const configured = card.dates?.[monthKey];
    return {
      closingDate: configured?.closingDate || defaultClosingDateString(card, selectedYear, selectedMonth),
      dueDate: configured?.dueDate || defaultDueDateString(card, selectedYear, selectedMonth),
    };
  };

  const currentDates = getCardDates();
  const datesConfigured = !!(card?.dates?.[monthKey]?.closingDate && card?.dates?.[monthKey]?.dueDate);

  const showAlert = (message, severity = 'success') => setSnackbar({ open: true, message, severity });

  const handleDeleteCard = () => {
    setMenuAnchor(null);
    if (!window.confirm('¿Eliminar esta tarjeta? Se borrará definitivamente, junto con su historial de compras.')) return;
    removeCardWithTransactions(cardId).then(() => {
      navigate(withQuery(paths.cards, { mes: selectedMonth, anio: selectedYear })); showAlert('Tarjeta eliminada', 'success');
    }).catch(() => showAlert('Error al eliminar', 'error'));
  };

  const handleSaveDates = async ({ closingDate, dueDate }) => {
    setSavingDates(true);
    try {
      await setCardDatesForMonth(cardId, monthKey, {
        closingDate: toISODate(closingDate),
        dueDate: toISODate(dueDate),
      });
      setDatesDialogOpen(false);
      showAlert('Fechas actualizadas', 'success');
    } catch {
      showAlert('Error al guardar las fechas', 'error');
    } finally {
      setSavingDates(false);
    }
  };

  const statement = userData?.creditCards?.[cardId]?.statements?.[monthKey];
  const hasPDF = !!statement;

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const currentMonth = today.getMonth() + 1;
  const currentYear = today.getFullYear();
  const nextMonth = currentMonth === 12 ? 1 : currentMonth + 1;
  const nextMonthYear = currentMonth === 12 ? currentYear + 1 : currentYear;

  const periodClosingDate = useMemo(
    () => (card ? getPeriodClosingDate(card, selectedYear, selectedMonth) : null),
    [card, selectedYear, selectedMonth]
  );

  const showUploadCard =
    !!periodClosingDate &&
    today.getTime() >= periodClosingDate.getTime() &&
    !hasPDF &&
    transactions.length > 0;

  const hasTransactionsInMonth = (year, month) => {
    const txs = userData?.creditCards?.transactions?.[cardId];
    if (!txs) return false;
    return Object.values(txs).some((tx) => {
      const d = parseDate(tx?.date);
      return !!d && d.getFullYear() === year && d.getMonth() + 1 === month;
    });
  };

  const targetNextMonth = selectedMonth === 12 ? 1 : selectedMonth + 1;
  const targetNextYear = selectedMonth === 12 ? selectedYear + 1 : selectedYear;
  const isTargetCurrentOrNext =
    (targetNextYear === currentYear && targetNextMonth === currentMonth) ||
    (targetNextYear === nextMonthYear && targetNextMonth === nextMonth);
  const nextDisabled = !isTargetCurrentOrNext && !hasTransactionsInMonth(targetNextYear, targetNextMonth);

  const cardTypeKey = getCardType(card?.cardType || card?.name);
  const cardGradient = getCardGradient(cardTypeKey);
  const cardLabel = getCardLabel(cardTypeKey);

  const shortClosingLabel = (() => {
    if (!currentDates?.closingDate) return null;
    const d = parseDate(currentDates.closingDate);
    if (!d) return null;
    return `${DAYS_SHORT[d.getDay()]} ${d.getDate()} ${getMonthName(d.getMonth() + 1).substring(0, 3)}`;
  })();

  const shortDueLabel = (() => {
    if (!currentDates?.dueDate) return null;
    const d = parseDate(currentDates.dueDate);
    if (!d) return null;
    return `${DAYS_SHORT[d.getDay()]} ${d.getDate()} ${getMonthName(d.getMonth() + 1).substring(0, 3)}`;
  })();

  if (!card) {
    const loading = cardId && !userData?.creditCards?.[cardId];
    return <Layout><Box sx={{ display: 'flex', justifyContent: 'center', pt: 8 }}><Typography color="text.secondary">{loading ? 'Cargando...' : 'Tarjeta no encontrada'}</Typography></Box></Layout>;
  }

  const summaryCard = (
    <CardSummaryCard
      cardTotal={cardTotal}
      cardTotalNativeUSD={cardTotalNativeUSD}
      cardGradient={cardGradient}
      cardLabel={cardLabel}
      datesConfigured={datesConfigured}
      shortClosingLabel={shortClosingLabel}
      shortDueLabel={shortDueLabel}
      onMenu={(e) => setMenuAnchor(e.currentTarget)}
      onOpenDates={() => setDatesDialogOpen(true)}
    />
  );

  return (
    <Layout title={card?.name} onBack={goBackToCards}>
      <MonthNav
        year={selectedYear}
        month={selectedMonth}
        onYearChange={setSelectedYear}
        onMonthChange={setSelectedMonth}
        onJump={(m, y) => setMonthYear(m, y)}
        disabledNext={nextDisabled}
      />

      {isDesktop ? (
        <CreditCardDetailDesktop
          cardTotal={cardTotal}
          cardTotalNativeUSD={cardTotalNativeUSD}
          transactions={transactions}
          cardGradient={cardGradient}
          cardLabel={cardLabel}
          datesConfigured={datesConfigured}
          shortClosingLabel={shortClosingLabel}
          shortDueLabel={shortDueLabel}
          onMenu={(e) => setMenuAnchor(e.currentTarget)}
          onOpenDates={() => setDatesDialogOpen(true)}
          hasPDF={hasPDF}
          statement={statement}
          onOpenPDF={() => openStatementPdf(statement)}
          showUploadCard={showUploadCard}
          onUpload={() => navigate(paths.cardStatement(cardId, { mes: selectedMonth, anio: selectedYear }))}
        />
      ) : (
        <PageContainer>
          <AnimatedGroup sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, position: 'relative' }}>
            <AnimatedItem>{summaryCard}</AnimatedItem>

            {hasPDF && (
              <AnimatedItem>
                <Card elevation={0} onClick={() => openStatementPdf(statement)} sx={{
                  borderRadius: 3, border: `1px solid ${theme.palette.divider}`, p: 3,
                  textAlign: 'center', cursor: 'pointer',
                  transition: '0.15s', '&:hover': { borderColor: theme.palette.primary.light },
                }}>
                  <Avatar sx={{ bgcolor: alpha(theme.palette.error.main, 0.12), color: theme.palette.error.main, width: 56, height: 56, mx: 'auto', mb: 1.5 }}>
                    <PictureAsPdfIcon />
                  </Avatar>
                  <Typography variant="body2" sx={{ fontWeight: 600 }} noWrap>{statement.fileName}</Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>
                    Ver resumen
                  </Typography>
                </Card>
              </AnimatedItem>
            )}

            {showUploadCard && (
              <AnimatedItem>
                <Card elevation={0} onClick={() => navigate(paths.cardStatement(cardId, { mes: selectedMonth, anio: selectedYear }))} sx={{
                  borderRadius: 3, border: `1px solid ${theme.palette.divider}`, p: 3,
                  textAlign: 'center', cursor: 'pointer',
                  transition: '0.15s', '&:hover': { borderColor: theme.palette.primary.light },
                }}>
                  <Avatar sx={{ bgcolor: alpha(theme.palette.primary.main, 0.12), color: theme.palette.primary.main, width: 56, height: 56, mx: 'auto', mb: 1.5 }}>
                    <UploadFileIcon />
                  </Avatar>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>
                    Subir resumen PDF
                  </Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>
                    Solo PDF · Máximo 10MB
                  </Typography>
                </Card>
              </AnimatedItem>
            )}

            {transactions.length === 0 ? (
              <AnimatedItem>
                <Card
                  elevation={0}
                  sx={{ borderRadius: 4, p: 4, textAlign: 'center', border: `1px dashed ${theme.palette.divider}` }}
                >
                  <Avatar sx={{ bgcolor: alpha(theme.palette.error.main, 0.12), color: theme.palette.error.main, width: 56, height: 56, mx: 'auto', mb: 1.5 }}>
                    <CreditCardIcon />
                  </Avatar>
                  <Typography variant="body2" color="text.secondary">
                    Sin movimientos en este período
                  </Typography>
                </Card>
              </AnimatedItem>
            ) : (
              <AnimatedItem>
                <CardTransactionsList transactions={transactions} />
              </AnimatedItem>
            )}
          </AnimatedGroup>
        </PageContainer>
      )}

      <Menu
        anchorEl={menuAnchor}
        open={Boolean(menuAnchor)}
        onClose={() => setMenuAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
      >
        <MenuItem onClick={() => { setMenuAnchor(null); navigate(paths.cardEdit(cardId), { state: { from: withQuery(location.pathname, { mes: selectedMonth, anio: selectedYear }) } }); }}>
          Editar tarjeta
        </MenuItem>
        <MenuItem onClick={handleDeleteCard} sx={{ color: theme.palette.error.main }}>
          Eliminar tarjeta
        </MenuItem>
      </Menu>

      <CreditCardDatesDialog
        open={datesDialogOpen}
        periodLabel={`${getMonthName(selectedMonth)} ${selectedYear}`}
        initialClosingDate={currentDates?.closingDate || ''}
        initialDueDate={currentDates?.dueDate || ''}
        saving={savingDates}
        onClose={() => setDatesDialogOpen(false)}
        onSave={handleSaveDates}
      />

      <Snackbar open={snackbar.open} autoHideDuration={5000} onClose={() => setSnackbar((s) => ({ ...s, open: false }))} anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}>
        <Alert onClose={() => setSnackbar((s) => ({ ...s, open: false }))} severity={snackbar.severity} variant="filled" sx={{ width: '100%', borderRadius: 2 }}>{snackbar.message}</Alert>
      </Snackbar>
    </Layout>
  );
};

export default CreditCardDetail;
