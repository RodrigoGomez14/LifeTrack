import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  Box, Typography, IconButton, TextField, Grid, Card, Button, Chip,
  Snackbar, Alert, alpha,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { AnimatedGroup, AnimatedItem, AnimatedSuccess, ReviewHeader, ReviewSection, ReviewStatGrid, ReviewStat, ReviewInfoList, ReviewInfoRow } from '../../design-system';
import CloseIcon from '@mui/icons-material/Close';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import BackspaceIcon from '@mui/icons-material/BackspaceOutlined';
import { useUserDataSlices } from '../../hooks/useUserDataSlices';
import { bulkUpdate, generateKey } from '../../services/database';
import { buildRefundUpdates, getRefundedAmount, getRefundableRemaining } from '../../domain/finances/refunds';
import { formatAmount, getDate, toISODate } from '../../utils';
import WizardProgressDots from '../../components/plants/WizardProgressDots';
import WizardFooter from '../../components/plants/WizardFooter';
import WizardShell from '../../components/shared/WizardShell';
import { useNumericKeypad } from '../../hooks/useNumericKeypad';

const COLOR = '#4CAF50';
const STEPS = 3;


const ProcesarDevolucion = () => {
  const theme = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const userData = useUserDataSlices('savings');

  const tx = location.state?.tx;
  const currentSavings = userData?.savings?.amountARS || 0;

  const [step, setStep] = useState(0);
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState(tx ? `Devolución de ${tx.description || ''}` : '');
  const [submitting, setSubmitting] = useState(false);
  const [snack, setSnack] = useState('');
  const [savedSnapshot, setSavedSnapshot] = useState(null);

  const refundAmount = parseFloat(amount.replace(',', '.')) || 0;
  const originalAmount = tx?.amount || 0;
  const alreadyRefunded = getRefundedAmount(tx);
  const refundableRemaining = getRefundableRemaining(tx);
  const isValid = refundAmount > 0 && refundAmount <= refundableRemaining;

  const goNext = () => setStep((s) => Math.min(s + 1, STEPS - 1));
  const goBack = () => setStep((s) => Math.max(s - 1, 0));

  const { handleKeyPress } = useNumericKeypad({
    value: amount,
    onChange: setAmount,
    active: step === 0 && !!tx,
  });

  if (!tx) {
    return (
      <Box sx={{ position: 'fixed', inset: 0, bgcolor: 'background.default', display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', zIndex: theme.zIndex.modal }}>
        <Typography variant="h6" color="text.secondary">Transacción no encontrada</Typography>
        <Typography variant="caption" color="text.disabled" sx={{ mt: 1, mb: 2 }}>Volvé a intentar desde la lista de gastos</Typography>
        <IconButton onClick={() => navigate(-1)} sx={{ color: 'text.secondary' }}><CloseIcon /></IconButton>
      </Box>
    );
  }

  const newSavings = currentSavings + refundAmount;
  const deltaText = `+ ${formatAmount(refundAmount)}`;

  const handleAmountPaste = (raw) => {
    const cleaned = raw.replace(/[^\d,.]/g, '');
    const normalized = cleaned.replace(/\./g, '').replace(',', '.');
    const num = parseFloat(normalized);
    if (isNaN(num)) return;
    const [int, dec] = num.toFixed(2).split('.');
    const intClean = int.replace(/^0+/, '') || '0';
    setAmount(dec ? `${intClean},${dec}` : intClean);
  };

  const amountDisplay = amount
    ? `$ ${amount.replace(/\B(?=(\d{3})+(?!\d))/g, '.')}`
    : '$ 0';

  const handleSubmit = async () => {
    if (!isValid || !tx._key) return;
    setSubmitting(true);
    try {
      const refundDate = getDate();
      const refundDateISO = toISODate(refundDate);
      const hasStoredRefunds = !!tx.refunds && Object.keys(tx.refunds).length > 0;
      const previousRefund = alreadyRefunded > 0 && !hasStoredRefunds
        ? {
          amount: alreadyRefunded,
          date: tx.refundDate,
          dateISO: tx.refundDateISO,
          description: tx.refundDescription,
        }
        : null;

      const { updates, totalRefunded, newSavings: updatedSavings } = buildRefundUpdates({
        expenseKey: tx._key,
        amount: refundAmount,
        alreadyRefunded,
        currentSavings,
        refundKey: generateKey(`expenses/${tx._key}/refunds`),
        savingsHistoryKey: generateKey('savings/amountARSHistory'),
        date: refundDate,
        dateISO: refundDateISO,
        description: description.trim(),
        previousRefund,
      });

      await bulkUpdate(updates);
      setSavedSnapshot({
        refundAmount,
        originalAmount,
        totalRefunded,
        description: description.trim(),
        newSavings: updatedSavings,
      });
    } catch {
      setSnack('Error al procesar');
    }
    setSubmitting(false);
  };

  if (savedSnapshot) {
    const snap = savedSnapshot;
    return (
      <WizardShell bare onClose={() => navigate(-1)}>
        <Box sx={{ position: 'fixed', inset: 0, bgcolor: 'background.default', zIndex: theme.zIndex.modal }}>
          <AnimatedSuccess color={COLOR} title="¡Devolución procesada!">
            <Typography variant="body2" color="text.secondary" sx={{ mb: 0.5 }}>
              + {formatAmount(snap.refundAmount)} devueltos
            </Typography>
            <Typography variant="caption" color="text.disabled" sx={{ display: 'block' }}>
              Acumulado: {formatAmount(snap.totalRefunded)} de {formatAmount(snap.originalAmount)}
            </Typography>
            {snap.description && (
              <Typography variant="caption" color="text.disabled" sx={{ mb: 3, display: 'block' }}>"{snap.description}"</Typography>
            )}
            <Chip label={`Ahorros  ${formatAmount(snap.newSavings)}`}
              sx={{ bgcolor: alpha(COLOR, 0.08), color: COLOR, fontWeight: 600, px: 1, mb: 4 }} />
            <Button fullWidth variant="contained" size="large" onClick={() => navigate(-1)}
              sx={{ maxWidth: 320, bgcolor: COLOR, color: 'white', borderRadius: 999, py: 1.5, fontWeight: 600, textTransform: 'none', '&:hover': { bgcolor: '#388E3C' } }}>
              Volver
            </Button>
          </AnimatedSuccess>
        </Box>
      </WizardShell>
    );
  }

  return (
    <WizardShell busy={submitting} bare onBack={step > 0 ? goBack : undefined} onClose={() => navigate(-1)} onEnter={isValid ? (step < STEPS - 1 ? goNext : handleSubmit) : undefined}>
      {/* Header */}
      <Box sx={{ display: 'flex', alignItems: 'center', px: 2, py: 1.5, borderBottom: `1px solid ${theme.palette.divider}` }}>
        {step > 0 ? <IconButton onClick={goBack} size="small"><ArrowBackIcon /></IconButton> : <Box sx={{ width: 36 }} />}
        <Typography variant="body2" sx={{ fontWeight: 600, flex: 1, textAlign: 'center' }}>Devolución</Typography>
        <IconButton onClick={() => navigate(-1)} size="small" sx={{ color: 'text.secondary' }}><CloseIcon /></IconButton>
      </Box>

      <WizardProgressDots total={STEPS} current={step} color={COLOR} />

      <Box sx={{ flex: 1, overflow: 'auto', display: 'flex', flexDirection: 'column' }}>
        {/* ── STEP 1: Monto ────────────────────────────────────────────── */}
        {step === 0 && (
          <AnimatedGroup sx={{ display: 'flex', flexDirection: 'column', gap: 2, flex: 1 }}>
            <AnimatedItem sx={{ flex: 1 }}>
              <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', px: 3 }}>
                <Typography variant="caption" sx={{ fontWeight: 700, letterSpacing: 1.5, color: 'text.secondary' }}>MONTO A DEVOLVER</Typography>
                <Typography variant="h2" sx={{ fontWeight: 700, color: COLOR, mt: 1, fontSize: { xs: '2.5rem', sm: '3.5rem' }, textAlign: 'center', wordBreak: 'break-all' }}>
                  {amountDisplay}
                </Typography>
                <Typography variant="caption" color="text.secondary" sx={{ mt: 1 }}>
                  Máximo: {formatAmount(refundableRemaining)}
                </Typography>
                {alreadyRefunded > 0 && (
                  <Typography variant="caption" color="text.disabled">
                    Ya devuelto: {formatAmount(alreadyRefunded)} de {formatAmount(originalAmount)}
                  </Typography>
                )}
              </Box>
            </AnimatedItem>

            <AnimatedItem>
              <Box sx={{ px: 3, pb: 2 }}>
                <Grid container spacing={1}>
                  {['1', '2', '3', '4', '5', '6', '7', '8', '9', ',', '0', 'backspace'].map((key) => (
                    <Grid item xs={4} key={key}>
                      <Button fullWidth onClick={() => handleKeyPress(key)}
                        sx={{ py: 2, fontSize: '1.5rem', color: 'text.primary', fontWeight: 500, '&:hover': { bgcolor: alpha(theme.palette.action.hover, 0.4) } }}>
                        {key === 'backspace' ? <BackspaceIcon /> : key}
                      </Button>
                    </Grid>
                  ))}
                </Grid>
                <TextField
                  value={amount}
                  onChange={(e) => handleAmountPaste(e.target.value)}
                  placeholder="O pegá el monto acá"
                  size="small"
                  fullWidth
                  sx={{ mt: 1, '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
                  inputProps={{ inputMode: 'decimal', autoComplete: 'off' }}
                />
              </Box>
            </AnimatedItem>
          </AnimatedGroup>
        )}

        {/* ── STEP 2: Descripción ───────────────────────────────────────── */}
        {step === 1 && (
          <AnimatedGroup sx={{ px: 3, pt: 2 }}>
            <AnimatedItem><Card variant="outlined" sx={{ p: 2, borderRadius: 2 }}>
              <TextField label="Descripción" value={description} onChange={(e) => setDescription(e.target.value)} fullWidth multiline rows={3} autoFocus
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }} />
            </Card></AnimatedItem>
          </AnimatedGroup>
        )}

        {/* ── STEP 3: Confirmación ──────────────────────────────────────── */}
        {step === 2 && (
          <AnimatedGroup sx={{ px: 3, pt: 2, pb: 2, display: 'flex', flexDirection: 'column', gap: 2.5 }}>
            <AnimatedItem>
              <ReviewHeader title="Confirmar devolución" />
            </AnimatedItem>

            <AnimatedItem>
              <ReviewSection label="DEVOLUCIÓN">
                <ReviewStatGrid>
                  <ReviewStat label="Gasto original" value={formatAmount(originalAmount)} color="error" />
                  <ReviewStat label={alreadyRefunded > 0 ? 'Esta devolución' : 'Devolución'} value={`+ ${formatAmount(refundAmount)}`} color={COLOR} />
                </ReviewStatGrid>
              </ReviewSection>
            </AnimatedItem>

            <AnimatedItem>
              <ReviewSection label="DETALLE">
                <ReviewInfoList>
                  {alreadyRefunded > 0 && (
                    <ReviewInfoRow label="Ya devuelto" value={formatAmount(alreadyRefunded)} />
                  )}
                  {alreadyRefunded > 0 && (
                    <ReviewInfoRow
                      label="Quedará por devolver"
                      value={formatAmount(Math.max(0, originalAmount - alreadyRefunded - refundAmount))}
                    />
                  )}
                  <ReviewInfoRow label="Fecha" value={getDate()} />
                  {description.trim() && <ReviewInfoRow label="Nota" value={description.trim()} />}
                </ReviewInfoList>
              </ReviewSection>
            </AnimatedItem>

            <AnimatedItem>
              <ReviewSection label="IMPACTO">
                <ReviewStat
                  label="Ahorros"
                  value={formatAmount(newSavings)}
                  sub={`antes ${formatAmount(currentSavings)} · ${deltaText}`}
                  color={COLOR}
                />
              </ReviewSection>
            </AnimatedItem>
          </AnimatedGroup>
        )}
      </Box>

      {step < STEPS - 1 ? (
        <WizardFooter label="Siguiente →" disabled={step === 0 ? !isValid : false} onClick={goNext} color={COLOR} />
      ) : (
        <WizardFooter label="Procesar devolución" disabled={!isValid} onClick={handleSubmit} loading={submitting} color={COLOR} />
      )}

      <Snackbar open={!!snack} autoHideDuration={3000} onClose={() => setSnack('')} anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}>
        <Alert severity={snack === 'Error al procesar' ? 'error' : 'success'} variant="filled" onClose={() => setSnack('')} sx={{ borderRadius: 2 }}>{snack}</Alert>
      </Snackbar>
    </WizardShell>
  );
};

export default ProcesarDevolucion;
