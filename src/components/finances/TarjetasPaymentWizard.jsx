import { useState, useMemo, useEffect } from 'react';
import {
  Box, Typography, IconButton, Button, Card, Checkbox, alpha,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import CloseIcon from '@mui/icons-material/Close';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import BackspaceIcon from '@mui/icons-material/BackspaceOutlined';
import { AdapterDateFns } from '@mui/x-date-pickers/AdapterDateFns';
import { LocalizationProvider, DatePicker } from '@mui/x-date-pickers';
import { es } from 'date-fns/locale';
import { useStore } from '../../store';
import { useUserDataSlices } from '../../hooks/useUserDataSlices';
import { formatAmount, formatAmountStr, getMonthName } from '../../utils';
import { selectableProps } from '../../utils/keyboard';
import { bulkUpdate, generateKey } from '../../services/database';
import {
  applyFundToInstallments,
  buildInstallmentAmounts,
  getCardClosingDates, filterAndSortBillingPeriodTransactions,
  buildPaymentUpdates,
} from '../finances/creditCardsHelpers';
import WizardProgressDots from '../plants/WizardProgressDots';
import WizardFooter from '../plants/WizardFooter';
import WizardShell from '../shared/WizardShell';
import { useNumericKeypad } from '../../hooks/useNumericKeypad';
import { AnimatedGroup, AnimatedItem, ReviewHeader, ReviewSection, ReviewStatGrid, ReviewStat, ReviewInfoList, ReviewInfoRow, ReviewDateRow } from '../../design-system';


const toDate = (str) => {
  if (!str) return new Date();
  const [d, m, y] = str.split('/');
  return new Date(+y, +m - 1, +d);
};
const fromDate = (date) => {
  if (!date) return null;
  const d = date instanceof Date ? date : new Date(date);
  return `${d.getDate().toString().padStart(2, '0')}/${(d.getMonth() + 1).toString().padStart(2, '0')}/${d.getFullYear()}`;
};

const TarjetasPaymentWizard = ({
  cards: inputCards,
  selectedYear,
  selectedMonth,
  onClose,
}) => {
  const theme = useTheme();
  const userData = useUserDataSlices('creditCards', 'savings', 'savingsFunds');
  const dollarRate = useStore((s) => s.dollarRate);

  const [step, setStep] = useState(0);
  const [customAmount, setCustomAmount] = useState('');
  const [customDate, setCustomDate] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [snack, setSnack] = useState('');

  const [numberOfPayments, setNumberOfPayments] = useState(1);
  const [paymentAmounts, setPaymentAmounts] = useState(['']);
  const [paymentDates, setPaymentDates] = useState(['']);
  const [selectedFundId, setSelectedFundId] = useState('');
  const [fundAmount, setFundAmount] = useState('');
  const [fundAmountEdited, setFundAmountEdited] = useState(false);

  // Pasos: monto (0) → cuotas (1) → cuotas individuales (si N>1) →
  // elegir fondo → monto del fondo → revisión.
  const installmentSteps = numberOfPayments > 1 ? numberOfPayments : 0;
  const fundPickStep = 2 + installmentSteps;
  const fundAmountStep = fundPickStep + 1;
  const reviewStep = fundPickStep + 2;
  const totalSteps = reviewStep + 1;

  const today = new Date();
  const monthName = getMonthName(selectedMonth);
  const monthKey = `${selectedYear}-${String(selectedMonth).padStart(2, '0')}`;

  const allCardTransactions = useMemo(() => {
    if (!userData?.creditCards || inputCards.length === 0) return {};
    const all = {};
    inputCards.forEach((card) => {
      const tx = userData.creditCards.transactions?.[card.id];
      if (!tx) return;
      const cardData = userData.creditCards[card.id];
      const { prevClosingDate, currentClosingDate } = getCardClosingDates(cardData, selectedYear, selectedMonth);
      all[card.id] = filterAndSortBillingPeriodTransactions(tx, prevClosingDate, currentClosingDate);
    });
    return all;
  }, [userData, inputCards, selectedYear, selectedMonth]);

  const rate = dollarRate?.venta || 1;

  const getCardTotal = (id) => {
    if (!allCardTransactions[id]) return 0;
    return allCardTransactions[id].reduce((sum, t) => {
      const ars = t.amount || 0;
      const usd = t.currency === 'USD' ? (t.amountUSD || 0) : 0;
      return sum + ars + usd * rate;
    }, 0);
  };

  // Se pagan siempre todas las tarjetas: no hay selección manual.
  const selectedCards = inputCards;

  const totalSelected = selectedCards.reduce((sum, c) => sum + getCardTotal(c.id), 0);

  const selectedAmount = customAmount
    ? (parseFloat(customAmount.replace(',', '.')) || 0)
    : totalSelected;

  const savingsARS = userData?.savings?.amountARS || 0;
  const currentSavings = savingsARS;
  const baseInstallmentAmounts = numberOfPayments > 1
    ? paymentAmounts.map((amount) => parseFloat(amount.replace(',', '.')) || 0)
    : [selectedAmount];

  // En el pago de tarjeta solo se ofrece el fondo destinado a la tarjeta.
  const funds = useMemo(() => Object.entries(userData?.savingsFunds || {})
    .map(([id, fund]) => ({ id, ...fund }))
    .filter((fund) => (fund.balance || 0) > 0
      && String(fund.name || '').toLowerCase().includes('tarjeta')), [userData]);

  const selectedFund = funds.find((fund) => fund.id === selectedFundId) || null;
  // El fondo se aplica entero a la cuota 1 (o al pago completo si es uno solo).
  // Si supera la cuota 1, esa cuota se ajusta y el resto se reparte entre las
  // cuotas que faltan. Si no alcanza, el resto sale de ahorros ARS.
  const maxFundWithdrawal = selectedFund
    ? Math.min(selectedFund.balance || 0, selectedAmount)
    : 0;
  const parsedFundAmount = selectedFund
    ? (fundAmountEdited ? (parseFloat(fundAmount.replace(',', '.')) || 0) : maxFundWithdrawal)
    : 0;
  const fundWithdrawalAmount = parsedFundAmount;
  const fundAmountDisplay = fundAmountEdited
    ? fundAmount
    : String(maxFundWithdrawal).replace('.', ',');
  // El fondo se aplica a la cuota 1. Si la supera, la cuota 1 pasa a ser el
  // monto del fondo y el resto se reparte entre las cuotas que faltan.
  const effectiveInstallmentAmounts = applyFundToInstallments(
    baseInstallmentAmounts,
    selectedAmount,
    fundWithdrawalAmount
  );
  const firstPaymentAmount = effectiveInstallmentAmounts[0] || 0;
  const effectivePaymentsTotalSum = effectiveInstallmentAmounts
    .reduce((sum, amount) => sum + amount, 0);
  const afterBalanceARS = savingsARS + fundWithdrawalAmount - firstPaymentAmount;

  const cardsWithBalance = inputCards.filter((c) => getCardTotal(c.id) > 0);

  const formatDisplay = (raw) => {
    if (!raw) return '-';
    const parts = raw.split(',');
    const int = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return parts[1] !== undefined ? `${int},${parts[1]}` : int;
  };

  // Mantiene las cuotas sincronizadas si cambia el monto total o la cantidad
  // de pagos. No se ejecuta al editar una cuota puntual (esos valores mandan).
  useEffect(() => {
    setPaymentAmounts(buildInstallmentAmounts(selectedAmount, numberOfPayments));
    setFundAmount('');
    setFundAmountEdited(false);
  }, [selectedAmount, numberOfPayments]);

  const handleNumberOfPayments = (n) => {
    setNumberOfPayments(n);
    setPaymentAmounts(buildInstallmentAmounts(selectedAmount, n));
    setFundAmount('');
    setFundAmountEdited(false);
    const dates = Array.from({ length: n }, (_, i) => {
      const d = new Date(today);
      if (i > 0) {
        // La primera cuota se paga hoy; las siguientes, cada viernes.
        const day = d.getDay();
        const daysUntilFriday = day <= 5 ? 5 - day : 5 + (7 - day);
        d.setDate(d.getDate() + daysUntilFriday + ((i - 1) * 7));
      }
      return `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`;
    });
    setPaymentDates(dates);
  };

  const updatePaymentAmount = (index, value) => {
    setPaymentAmounts((prev) => {
      const next = [...prev];
      next[index] = value;
      return next;
    });
  };

  // Permite editar la fecha de cada cuota (aunque venga prellenada por la regla).
  const setPaymentDateAt = (index, dateStr) => {
    if (!dateStr) return;
    setPaymentDates((prev) => {
      const next = [...prev];
      next[index] = dateStr;
      return next;
    });
  };

  const paymentsTotalSum = paymentAmounts.reduce((sum, a) => sum + (parseFloat(a.replace(',', '.')) || 0), 0);
  const paymentsRemaining = selectedAmount - paymentsTotalSum;
  const isComplete = Math.abs(paymentsRemaining) < 0.01;      
  const handleSubmit = async () => {
    if (selectedAmount <= 0) return;
    if (numberOfPayments > 1 && !isComplete) return;

    // El modelo actual marca la tarjeta como pagada cuando existe un registro
    // del período. Para no mentir con un pago parcial, se bloquea pagar menos
    // que el total. Pagar de más sí se permite (por ejemplo, si el resumen real
    // incluye algún cargo que la app no tiene cargado).
    if (selectedAmount < totalSelected - 0.01) {
      setSnack('El pago parcial todavía no está soportado. Pagá el total del período o registrá el movimiento manualmente.');
      return;
    }

    if (selectedFund && (fundWithdrawalAmount <= 0 || fundWithdrawalAmount > maxFundWithdrawal)) {
      setSnack('El monto a retirar del fondo no es válido.');
      return;
    }

    setSubmitting(true);
    try {
      const cardTotals = {};
      selectedCards.forEach((c) => { cardTotals[c.id] = getCardTotal(c.id); });
      const cardsToPay = selectedCards.filter((c) => cardTotals[c.id] > 0);
      if (cardsToPay.length === 0) { setSubmitting(false); return; }

      const defaultDate = `${today.getDate()}/${today.getMonth() + 1}/${today.getFullYear()}`;
      const paymentGroup = Date.now().toString(36);
      const actualPaymentDates = numberOfPayments > 1 ? paymentDates : [customDate || defaultDate];
      const actualPaymentAmounts = effectiveInstallmentAmounts;

      // Primera cuota: impacta ahorros. Las demás se guardan en el mismo
      // bulkUpdate como gastos pendientes (solo falta descontar ahorros).
      const expenseKeys = Array.from({ length: numberOfPayments }, () => generateKey('expenses'));
      const savingsHistoryKey = generateKey('savings/amountARSHistory');
      const singleCard = cardsToPay.length === 1 ? cardsToPay[0] : null;
      const fundWithdrawal = selectedFund && fundWithdrawalAmount > 0
        ? {
          fundId: selectedFund.id,
          fundName: selectedFund.name,
          amount: fundWithdrawalAmount,
          currentFundBalance: selectedFund.balance || 0,
          fundHistoryKey: generateKey(`savingsFunds/${selectedFund.id}/history`),
          savingsHistoryKey: generateKey('savings/amountARSHistory'),
        }
        : null;
      const updates = buildPaymentUpdates({
        cards: cardsToPay,
        cardTotals,
        paymentMonthKey: monthKey,
        selectedMonth, selectedYear, monthName,
        roundedAmount: actualPaymentAmounts[0],
        numberOfPayments,
        paymentDates: actualPaymentDates,
        paymentAmounts: actualPaymentAmounts,
        totalPaid: selectedAmount,
        dollarRateVenta: rate,
        currentSavings,
        expenseKeys,
        savingsHistoryKey,
        source: 'ars',
        totalInstallments: numberOfPayments,
        allPaymentAmounts: actualPaymentAmounts,
        installmentDates: actualPaymentDates,
        pendingPaymentGroup: paymentGroup,
        cardId: singleCard?.id || null,
        cardName: singleCard?.name || cardsToPay.map((c) => c.name).join(', '),
        cardIds: cardsToPay.map((c) => c.id),
        fundWithdrawal,
      });
      await bulkUpdate(updates);

      setSnack('Pago registrado');
      setTimeout(() => onClose(), 600);
    } catch (err) {

      setSnack(`Error: ${err.message || 'al procesar el pago'}`);
    }
    setSubmitting(false);
  };

  const goNext = () => setStep((s) => s + 1);
  const goBack = () => setStep((s) => s - 1);

  const { handleKeyPress } = useNumericKeypad({
    value: customAmount,
    onChange: setCustomAmount,
    active: step === 0,
  });

  const installmentIndex = step - 2;
  const isInstallmentStep = installmentSteps > 0 && step >= 2 && step < fundPickStep;
  const installmentAmount = isInstallmentStep ? (paymentAmounts[installmentIndex] || '') : '';
  const { handleKeyPress: handleInstallmentKeyPress } = useNumericKeypad({
    value: installmentAmount,
    onChange: (val) => { if (isInstallmentStep) updatePaymentAmount(installmentIndex, val); },
    active: isInstallmentStep,
  });

  const { handleKeyPress: handleFundKeyPress } = useNumericKeypad({
    value: fundAmount,
    onChange: (value) => {
      setFundAmount(value);
      setFundAmountEdited(true);
    },
    active: step === fundAmountStep && Boolean(selectedFund),
  });

  const selectFund = (fund) => {
    setSelectedFundId(fund.id);
    setFundAmount('');
    setFundAmountEdited(false);
    setStep(fundAmountStep);
  };

  const clearFund = () => {
    setSelectedFundId('');
    setFundAmount('');
    setFundAmountEdited(false);
  };

  const selectNoFund = () => {
    clearFund();
    setStep(reviewStep);
  };

  const handleFundPickNext = () => {
    setStep(selectedFund ? fundAmountStep : reviewStep);
  };

  return (
    <LocalizationProvider dateAdapter={AdapterDateFns} adapterLocale={es}>
    <WizardShell busy={submitting} bare onBack={step > 0 ? goBack : undefined} onClose={onClose} onEnter={() => {
      if (step === 0) { if (selectedAmount > 0) goNext(); return; }
      if (step === 1) { if (numberOfPayments > 0) goNext(); return; }
      if (isInstallmentStep) {
        const amt = parseFloat(installmentAmount.replace(',', '.')) || 0;
        if (amt > 0) goNext();
        return;
      }
      if (step === fundPickStep) {
        handleFundPickNext();
        return;
      }
      if (step === fundAmountStep) {
        if (fundWithdrawalAmount > 0 && fundWithdrawalAmount <= maxFundWithdrawal) goNext();
        return;
      }
      if (step === reviewStep && !(numberOfPayments > 1 && !isComplete)) handleSubmit();
    }}>
      {/* Header */}
      <Box sx={{ display: 'flex', alignItems: 'center', px: 2, py: 1.5, borderBottom: `1px solid ${theme.palette.divider}` }}>
        {step > 0 ? (
          <IconButton onClick={goBack} size="small"><ArrowBackIcon /></IconButton>
) : (
            <Box sx={{ width: 36 }} />
          )}
        <Typography variant="body2" sx={{ fontWeight: 600, flex: 1, textAlign: 'center' }}>Registrar pago</Typography>
        <IconButton onClick={onClose} size="small" sx={{ color: 'text.secondary' }}><CloseIcon /></IconButton>
      </Box>

      <WizardProgressDots total={totalSteps} current={step} />

      {/* Step 0: Amount */}
      {step === 0 && (
        cardsWithBalance.length === 0 ? (
          <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', px: 3, gap: 2 }}>
            <Typography variant="body2" color="text.secondary" sx={{ textAlign: 'center' }}>
              No hay tarjetas con saldo este mes
            </Typography>
            <Button variant="contained" onClick={onClose}
              sx={{ borderRadius: 999, px: 4, py: 1.25, fontWeight: 600, textTransform: 'none' }}>
              Volver
            </Button>
          </Box>
        ) : (
        <Box sx={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
        <AnimatedGroup sx={{ display: 'flex', flexDirection: 'column', gap: 2, flex: 1, minHeight: 0, overflowY: 'auto' }}>
          <AnimatedItem sx={{ flex: 1, display: 'flex' }}>
          <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', px: 3 }}>
            <Typography variant="caption" sx={{ fontWeight: 700, letterSpacing: 1.5, color: 'text.secondary' }}>
              MONTO A PAGAR
            </Typography>
            <Typography variant="h3" sx={{ fontWeight: 800, color: 'primary.main', mt: 1 }}>
                            {customAmount ? `$ ${formatDisplay(customAmount)}` : formatAmount(selectedAmount)}
            </Typography>
          </Box>
          </AnimatedItem>

          <AnimatedItem>
          <Box sx={{ px: 3, pb: 2 }}>
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 1 }}>
              {['1', '2', '3', '4', '5', '6', '7', '8', '9', ',', '0', 'backspace'].map((key) => (
                <Button key={key} fullWidth onClick={() => handleKeyPress(key)}
                  sx={{ height: 'clamp(48px, 7.2vh, 72px)', py: 0, fontSize: '1.5rem', color: 'text.primary', fontWeight: 500, '&:hover': { bgcolor: alpha(theme.palette.action.hover, 0.4) } }}>
                  {key === 'backspace' ? <BackspaceIcon /> : key}
                </Button>
              ))}
            </Box>
          </Box>
          </AnimatedItem>
        </AnimatedGroup>

        <Box sx={{ px: 3, pb: 3, pt: 1, flexShrink: 0 }}>
          <Button fullWidth variant="contained" disabled={selectedAmount <= 0} onClick={goNext}
            sx={{ borderRadius: 999, py: 1.5, fontWeight: 600, textTransform: 'none', fontSize: '1rem' }}>
            Siguiente →
          </Button>
        </Box>
        </Box>
        )
      )}

      {/* Step 1: Cuotas */}
      {step === 1 && (
        <Box sx={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
          <Box sx={{ flex: 1, minHeight: 0, overflow: 'auto', px: 3, pb: 3 }}>
            <Typography variant="caption" sx={{ fontWeight: 700, letterSpacing: 1, color: 'text.secondary', display: 'block', mb: 2 }}>
              ¿EN CUÁNTOS PAGOS?
            </Typography>
            <AnimatedGroup>
            {[1, 2, 3, 4].map((n) => (
              <AnimatedItem key={n}>
              <Card
                key={n}
                variant="outlined"
                {...selectableProps({
                  role: 'radio',
                  selected: numberOfPayments === n,
                  onActivate: () => {
                    handleNumberOfPayments(n);
                    setStep(2);
                  },
                  label: `${n} pago${n > 1 ? 's' : ''}`,
                })}
                sx={{
                  display: 'flex', alignItems: 'center', gap: 1.5, px: 2, py: 1.5, mb: 1,
                  borderRadius: 2, cursor: 'pointer',
                  borderColor: numberOfPayments === n ? 'error.main' : theme.palette.divider,
                  borderWidth: numberOfPayments === n ? 2 : 1,
                  bgcolor: numberOfPayments === n ? alpha(theme.palette.error.main, 0.04) : 'transparent',
                  transition: '0.12s',
                  '&:hover': { borderColor: theme.palette.error.light },
                }}
              >
                <Checkbox checked={numberOfPayments === n} inputProps={{ tabIndex: -1, 'aria-hidden': true }} sx={{ color: numberOfPayments === n ? 'error.main' : 'text.disabled' }} />
                <Typography variant="body2" sx={{ fontWeight: numberOfPayments === n ? 700 : 500 }}>
                  {n} pago{n > 1 ? 's' : ''}
                </Typography>
              </Card>
              </AnimatedItem>
            ))}
            </AnimatedGroup>
          </Box>
          <WizardFooter label="Siguiente" disabled={numberOfPayments <= 0} onClick={goNext} />
        </Box>
      )}

      {/* Individual payment steps (N>1) */}
      {isInstallmentStep && (() => {
        const paymentIndex = installmentIndex;
        const amt = paymentAmounts[paymentIndex] || '';
        const amtNum = parseFloat(amt.replace(',', '.')) || 0;

        return (
          <AnimatedGroup key={step} sx={{ display: 'flex', flexDirection: 'column', gap: 2, flex: 1 }}>
            <AnimatedItem sx={{ flex: 1, display: 'flex' }}>
            <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', px: 3 }}>
              <Typography variant="caption" sx={{ fontWeight: 700, letterSpacing: 1.5, color: 'text.secondary' }}>
                PAGO {paymentIndex + 1}/{numberOfPayments}
              </Typography>
              <Typography variant="h3" sx={{ fontWeight: 800, color: 'error.main', mt: 1 }}>
                {formatAmountStr(amt)}
              </Typography>
            </Box>
            </AnimatedItem>

            <AnimatedItem>
            <Box sx={{ px: 3, pb: 2 }}>
              <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 1 }}>
                {['1', '2', '3', '4', '5', '6', '7', '8', '9', ',', '0', 'backspace'].map((key) => (
                  <Button key={key} fullWidth onClick={() => handleInstallmentKeyPress(key)}
                    sx={{ py: 2, fontSize: '1.5rem', color: 'text.primary', fontWeight: 500, '&:hover': { bgcolor: alpha(theme.palette.action.hover, 0.4) } }}>
                    {key === 'backspace' ? <BackspaceIcon /> : key}
                  </Button>
                ))}
              </Box>
            </Box>
            </AnimatedItem>

            <AnimatedItem>
            <Box sx={{ px: 3, pb: 3 }}>
              <WizardFooter label="Siguiente" disabled={amtNum <= 0} onClick={goNext} />
            </Box>
            </AnimatedItem>
          </AnimatedGroup>
        );
      })()}

      {/* Step: Elegir fondo */}
      {step === fundPickStep && (
        <Box sx={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
          <AnimatedGroup sx={{ flex: 1, minHeight: 0, overflowY: 'auto', px: 3, pt: 1, pb: 2, display: 'flex', flexDirection: 'column', gap: 1 }}>
            <AnimatedItem>
              <Card
                variant="outlined"
                {...selectableProps({
                  role: 'radio',
                  selected: !selectedFund,
                  onActivate: selectNoFund,
                  label: 'No usar fondo',
                })}
                sx={{
                  display: 'flex', alignItems: 'center', gap: 1.5, px: 2, py: 1.5,
                  borderRadius: 2, cursor: 'pointer',
                  borderColor: !selectedFund ? 'secondary.main' : theme.palette.divider,
                  borderWidth: !selectedFund ? 2 : 1,
                  bgcolor: !selectedFund ? alpha(theme.palette.secondary.main, 0.04) : 'transparent',
                  transition: '0.12s',
                  '&:hover': { borderColor: theme.palette.secondary.light },
                }}
              >
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>No usar fondo</Typography>
                  <Typography variant="caption" color="text.secondary">El pago sale solo de tus ahorros</Typography>
                </Box>
                <Checkbox checked={!selectedFund} inputProps={{ tabIndex: -1, 'aria-hidden': true }} sx={{ color: !selectedFund ? 'secondary.main' : 'text.disabled' }} />
              </Card>
            </AnimatedItem>

            {funds.map((fund) => {
              const isSelected = selectedFundId === fund.id;
              return (
                <AnimatedItem key={fund.id}>
                  <Card
                    variant="outlined"
                    {...selectableProps({
                      role: 'radio',
                      selected: isSelected,
                      onActivate: () => selectFund(fund),
                      label: `Usar ${fund.name}`,
                    })}
                    sx={{
                      display: 'flex', alignItems: 'center', gap: 1.5, px: 2, py: 1.5,
                      borderRadius: 2, cursor: 'pointer',
                      borderColor: isSelected ? 'secondary.main' : theme.palette.divider,
                      borderWidth: isSelected ? 2 : 1,
                      bgcolor: isSelected ? alpha(theme.palette.secondary.main, 0.04) : 'transparent',
                      transition: '0.12s',
                      '&:hover': { borderColor: theme.palette.secondary.light },
                    }}
                  >
                    <Box sx={{ width: 4, minHeight: 44, borderRadius: 2, background: theme.palette.secondary.main, flexShrink: 0, alignSelf: 'stretch' }} />
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Typography variant="body2" sx={{ fontWeight: 600 }} noWrap>{fund.name}</Typography>
                      <Typography variant="caption" color="text.secondary">Saldo {formatAmount(fund.balance)}</Typography>
                    </Box>
                    <Checkbox checked={isSelected} inputProps={{ tabIndex: -1, 'aria-hidden': true }} sx={{ color: isSelected ? 'secondary.main' : 'text.disabled' }} />
                  </Card>
                </AnimatedItem>
              );
            })}

            {funds.length === 0 && (
              <AnimatedItem>
                <Typography variant="body2" color="text.secondary" sx={{ textAlign: 'center', py: 3 }}>
                  No hay un fondo &quot;Tarjeta&quot; con saldo. Podés continuar sin fondo.
                </Typography>
              </AnimatedItem>
            )}
          </AnimatedGroup>

          <WizardFooter label="Siguiente" onClick={handleFundPickNext} />
        </Box>
      )}

      {/* Step: Monto del fondo */}
      {step === fundAmountStep && selectedFund && (
        <Box sx={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
          <AnimatedGroup sx={{ display: 'flex', flexDirection: 'column', gap: 2, flex: 1, minHeight: 0, overflowY: 'auto' }}>
            <AnimatedItem sx={{ flex: 1, display: 'flex' }}>
              <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', px: 3 }}>
                <Typography variant="caption" sx={{ fontWeight: 700, letterSpacing: 1.5, color: 'text.secondary' }}>
                  MONTO A RETIRAR
                </Typography>
                <Typography variant="h3" sx={{ fontWeight: 800, color: 'secondary.main', mt: 1 }}>
                  {formatAmountStr(fundAmountDisplay)}
                </Typography>
                <Typography variant="caption" color="text.secondary" sx={{ mt: 1 }}>
                  Saldo en fondo: {formatAmount(selectedFund.balance)} · Máximo: {formatAmount(maxFundWithdrawal)}
                </Typography>
              </Box>
            </AnimatedItem>

            <AnimatedItem>
              <Box sx={{ px: 3, pb: 2 }}>
                <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 1 }}>
                  {['1', '2', '3', '4', '5', '6', '7', '8', '9', ',', '0', 'backspace'].map((key) => (
                    <Button key={key} fullWidth onClick={() => handleFundKeyPress(key)}
                      sx={{ height: 'clamp(48px, 7.2vh, 72px)', py: 0, fontSize: '1.5rem', color: 'text.primary', fontWeight: 500, '&:hover': { bgcolor: alpha(theme.palette.action.hover, 0.4) } }}>
                      {key === 'backspace' ? <BackspaceIcon /> : key}
                    </Button>
                  ))}
                </Box>
              </Box>
            </AnimatedItem>
          </AnimatedGroup>

          <WizardFooter
            label="Siguiente"
            disabled={fundWithdrawalAmount <= 0 || fundWithdrawalAmount > maxFundWithdrawal}
            onClick={goNext}
          />
        </Box>
      )}

      {/* Step N: Review */}
      {step === reviewStep && (
        <Box sx={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
          <AnimatedGroup sx={{ flex: 1, minHeight: 0, overflow: 'auto', px: 3, pt: 2, pb: 2, display: 'flex', flexDirection: 'column', gap: 2.5 }}>
            <AnimatedItem><ReviewHeader /></AnimatedItem>

            <AnimatedItem>
              <ReviewSection label="PAGO">
                <ReviewStat
                  label="Monto a pagar"
                  value={formatAmount(selectedAmount)}
                  color="error"
                  hero
                  sx={{ minHeight: 100 }}
                />
                {selectedAmount > totalSelected + 0.01 && (
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1, textAlign: 'center' }}>
                    Incluye {formatAmount(selectedAmount - totalSelected)} por encima del total del período.
                  </Typography>
                )}
              </ReviewSection>
            </AnimatedItem>

            <AnimatedItem>
              <ReviewSection label={`TARJETAS · ${selectedCards.filter((c) => getCardTotal(c.id) > 0).length}`}>
                <ReviewInfoList>
                  {selectedCards.filter((c) => getCardTotal(c.id) > 0).map((c) => (
                    <ReviewInfoRow
                      key={c.id}
                      label={c.name}
                      value={formatAmount(getCardTotal(c.id))}
                      color={theme.palette.error.light}
                    />
                  ))}
                </ReviewInfoList>
              </ReviewSection>
            </AnimatedItem>

            {fundWithdrawalAmount > 0 && selectedFund && (
              <AnimatedItem>
                <ReviewSection label="FONDO">
                  <ReviewInfoList>
                    <ReviewInfoRow label="Fondo" value={selectedFund.name} />
                    <ReviewInfoRow
                      label={numberOfPayments > 1 ? 'Aplicado a cuota 1' : 'Aplicado al pago'}
                      value={`− ${formatAmount(fundWithdrawalAmount)}`}
                      color={theme.palette.error.light}
                    />
                  </ReviewInfoList>
                  {numberOfPayments > 1
                    && fundWithdrawalAmount > (baseInstallmentAmounts[0] || 0) + 0.005 && (
                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
                      La cuota 1 se ajustó al monto del fondo y el resto se repartió entre las cuotas siguientes.
                    </Typography>
                  )}
                </ReviewSection>
              </AnimatedItem>
            )}

            {numberOfPayments <= 1 && (
              <AnimatedItem>
                <ReviewSection label="FECHA">
                  <ReviewDateRow>
                    <DatePicker
                      value={customDate ? toDate(customDate) : today}
                      onChange={(date) => {
                        if (date) setCustomDate(fromDate(date));
                      }}
                      slotProps={{ textField: { size: 'small', sx: { '& .MuiOutlinedInput-root': { borderRadius: 2 } } } }}
                    />
                  </ReviewDateRow>
                </ReviewSection>
              </AnimatedItem>
            )}

            {numberOfPayments > 1 && (
              <AnimatedItem>
                <ReviewSection label={`CUOTAS · ${numberOfPayments}`}>
                  <ReviewInfoList>
                    {effectiveInstallmentAmounts.map((amtNum, i) => {
                      return (
                        <ReviewInfoRow key={i} label={`Cuota ${i + 1}/${numberOfPayments}`}>
                          <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 0.75 }}>
                            <Typography variant="body2" sx={{ fontWeight: 600, color: theme.palette.error.light }}>
                              {formatAmount(amtNum)}
                            </Typography>
                            <DatePicker
                              value={paymentDates[i] ? toDate(paymentDates[i]) : today}
                              onChange={(date) => date && setPaymentDateAt(i, fromDate(date))}
                              slotProps={{
                                textField: {
                                  size: 'small',
                                  sx: { width: 150, '& .MuiOutlinedInput-root': { borderRadius: 2 } },
                                },
                              }}
                            />
                          </Box>
                        </ReviewInfoRow>
                      );
                    })}
                    <ReviewInfoRow
                      label="Total"
                      value={formatAmount(effectivePaymentsTotalSum)}
                      color="error.main"
                      sx={{ bgcolor: alpha(theme.palette.error.main, 0.04) }}
                    />
                  </ReviewInfoList>
                </ReviewSection>
              </AnimatedItem>
            )}

            <AnimatedItem>
              <ReviewSection label="IMPACTO">
                {fundWithdrawalAmount > 0 && selectedFund ? (
                  <ReviewStatGrid>
                    <ReviewStat
                      label="Ahorros"
                      value={formatAmount(afterBalanceARS)}
                      sub={`antes ${formatAmount(currentSavings)} · + ${formatAmount(fundWithdrawalAmount)} · − ${formatAmount(firstPaymentAmount)}`}
                      color="error"
                    />
                    <ReviewStat
                      label="Fondo"
                      value={formatAmount((selectedFund.balance || 0) - fundWithdrawalAmount)}
                      sub={`antes ${formatAmount(selectedFund.balance)} · − ${formatAmount(fundWithdrawalAmount)}`}
                      color="error"
                    />
                  </ReviewStatGrid>
                ) : (
                  <ReviewStat
                    label="Ahorros"
                    value={formatAmount(afterBalanceARS)}
                    sub={`antes ${formatAmount(currentSavings)} · − ${formatAmount(firstPaymentAmount)}`}
                    color="error"
                  />
                )}
              </ReviewSection>
            </AnimatedItem>
          </AnimatedGroup>

          <WizardFooter
            label="Confirmar pago"
            disabled={selectedAmount <= 0
              || (numberOfPayments > 1 && !isComplete)
              || (Boolean(selectedFund) && (fundWithdrawalAmount <= 0 || fundWithdrawalAmount > maxFundWithdrawal))}
            loading={submitting}
            onClick={handleSubmit}
          />
        </Box>
      )}

      {/* Snackbar */}
      {snack && (
        <Box sx={{ position: 'absolute', bottom: 100, left: '50%', transform: 'translateX(-50%)', zIndex: 20, bgcolor: 'success.main', color: '#fff', px: 3, py: 1.5, borderRadius: 3, fontWeight: 600, fontSize: '0.9rem', boxShadow: 3 }}>
          {snack}
        </Box>
      )}
    </WizardShell>
    </LocalizationProvider>
  );
};

export default TarjetasPaymentWizard;
