import React, { useState } from 'react';
import {
  Box, Typography, IconButton, TextField, Button, Chip, alpha,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import CloseIcon from '@mui/icons-material/Close';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import BackspaceIcon from '@mui/icons-material/BackspaceOutlined';
import { AdapterDateFns } from '@mui/x-date-pickers/AdapterDateFns';
import { LocalizationProvider, DatePicker } from '@mui/x-date-pickers';
import { es } from 'date-fns/locale';
import { useUserDataSlices } from '../../hooks/useUserDataSlices';
import { formatAmount, formatAmountStr, getDate } from '../../utils';
import { transferToFund } from '../../services/savings';
import WizardProgressDots from '../plants/WizardProgressDots';
import WizardFooter from '../plants/WizardFooter';
import WizardShell from '../shared/WizardShell';
import { useNumericKeypad } from '../../hooks/useNumericKeypad';
import {
  AnimatedGroup,
  AnimatedItem,
  AnimatedSuccess,
  ReviewHeader,
  ReviewSection,
  ReviewStatGrid,
  ReviewStat,
  ReviewInfoList,
  ReviewInfoRow,
  ReviewDateRow,
} from '../../design-system';

const TOTAL_STEPS = 3;
const keypadKeys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', ',', '0', 'backspace'];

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

const WithdrawFundWizard = ({ fund, onClose, onSuccess }) => {
  const theme = useTheme();
  const userData = useUserDataSlices('savings');
  const [step, setStep] = useState(0);
  const [amountStr, setAmountStr] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [savedSnapshot, setSavedSnapshot] = useState(null);
  const [customDate, setCustomDate] = useState(null);

  const savingsARS = userData?.savings?.amountARS || 0;
  const fundBalance = fund.balance || 0;
  const parsedAmount = amountStr ? parseFloat(amountStr.replace(',', '.')) || 0 : 0;

  const handleSubmit = async () => {
    if (parsedAmount <= 0 || parsedAmount > fundBalance) return;
    setSubmitting(true);
    try {
      await transferToFund({
        fundId: fund.id,
        amount: -parsedAmount,
        currentFundBalance: fundBalance,
        currentSavings: savingsARS,
        transactionData: {
          type: 'withdrawal',
          amount: parsedAmount,
          description: description.trim() || `Retiro de ${fund.name}`,
          date: customDate || getDate(),
          timestamp: Date.now(),
          newTotal: fundBalance - parsedAmount,
        },
      });
      setSavedSnapshot({
        amount: parsedAmount,
        fundName: fund.name,
        newFundBalance: fundBalance - parsedAmount,
        newSavings: savingsARS + parsedAmount,
      });
    } catch (err) {
      window.alert(err?.message || 'No se pudo registrar el retiro. Reintentá.');
    }
    setSubmitting(false);
  };

  const goNext = () => setStep((s) => s + 1);

  const { handleKeyPress } = useNumericKeypad({
    value: amountStr,
    onChange: setAmountStr,
    active: step === 0,
  });
  const goBack = () => setStep((s) => s - 1);

  if (savedSnapshot) {
    const s = savedSnapshot;
    return (
      <WizardShell bare onClose={onClose}>
        <AnimatedSuccess color={theme.palette.error.main} title="¡Retiro realizado!">
          <Typography variant="h4" sx={{ fontWeight: 700, color: 'error.main', mb: 0.5 }}>{formatAmount(s.amount)}</Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>{s.fundName}</Typography>
          <Chip label={`${s.fundName}  ${formatAmount(s.newFundBalance)}`} sx={{ bgcolor: alpha(theme.palette.error.main, 0.1), color: 'error.main', fontWeight: 600, mb: 4 }} />
          <Button fullWidth variant="contained" size="large" onClick={onClose}
            sx={{ maxWidth: 320, bgcolor: 'error.main', color: 'white', borderRadius: 999, py: 1.5, fontWeight: 600, textTransform: 'none', '&:hover': { bgcolor: theme.palette.error.dark } }}>
            Volver a Ahorros
          </Button>
        </AnimatedSuccess>
      </WizardShell>
    );
  }

  return (
    <LocalizationProvider dateAdapter={AdapterDateFns} adapterLocale={es}>
    <WizardShell busy={submitting} bare onBack={step > 0 ? goBack : undefined} onClose={onClose} onEnter={() => {
      if (step === 0) { if (parsedAmount > 0 && parsedAmount <= fundBalance) goNext(); }
      else if (step === 1) goNext();
      else if (step === 2) handleSubmit();
    }}>
      <Box sx={{ display: 'flex', alignItems: 'center', px: 2, py: 1.5, borderBottom: `1px solid ${theme.palette.divider}` }}>
        {step > 0 ? <IconButton onClick={goBack} size="small"><ArrowBackIcon /></IconButton> : <Box sx={{ width: 36 }} />}
        <Typography variant="body2" sx={{ fontWeight: 600, flex: 1, textAlign: 'center' }}>Retirar de {fund.name}</Typography>
        <IconButton onClick={onClose} size="small" sx={{ color: 'text.secondary' }}><CloseIcon /></IconButton>
      </Box>

      <WizardProgressDots total={TOTAL_STEPS} current={step} />

      {/* Step 0: Amount */}
      {step === 0 && (
        <Box sx={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
        <AnimatedGroup sx={{ display: 'flex', flexDirection: 'column', gap: 2, flex: 1, minHeight: 0, overflowY: 'auto' }}>
          <AnimatedItem sx={{ flex: 1, display: 'flex' }}>
          <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', px: 3 }}>
            <Typography variant="caption" sx={{ fontWeight: 700, letterSpacing: 1.5, color: 'text.secondary' }}>
              MONTO A RETIRAR
            </Typography>
            <Typography variant="h3" sx={{ fontWeight: 800, color: theme.palette.error.main, mt: 1 }}>
              {formatAmountStr(amountStr)}
            </Typography>
            <Typography variant="caption" color="text.secondary" sx={{ mt: 1 }}>
              Saldo en fondo: {formatAmount(fundBalance)}
            </Typography>
          </Box>
          </AnimatedItem>

          <AnimatedItem>
          <Box sx={{ px: 3, pb: 2 }}>
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 1 }}>
              {keypadKeys.map((key) => (
                <Box
                  key={key}
                  component="button"
                  onClick={() => handleKeyPress(key)}
                  sx={{
                    height: 'clamp(48px, 7.2vh, 72px)', py: 0, fontSize: '1.5rem', color: 'text.primary', fontWeight: 500,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    border: 'none', bgcolor: 'transparent', cursor: 'pointer',
                    borderRadius: 2,
                    '&:hover': { bgcolor: alpha(theme.palette.action.hover, 0.4) },
                    '&:active': { bgcolor: alpha(theme.palette.action.hover, 0.6) },
                  }}
                >
                  {key === 'backspace' ? <BackspaceIcon /> : key}
                </Box>
              ))}
            </Box>
          </Box>
          </AnimatedItem>
        </AnimatedGroup>

        <WizardFooter label="Siguiente" disabled={parsedAmount <= 0 || parsedAmount > fundBalance} onClick={goNext} />
        </Box>
      )}

      {/* Step 1: Description */}
      {step === 1 && (
        <AnimatedGroup sx={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
          <AnimatedItem sx={{ flex: 1, px: 3, pt: 2 }}>
            <TextField
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Descripción (opcional)"
              fullWidth
              multiline
              rows={3}
              autoFocus
              InputProps={{ sx: { borderRadius: 2 } }}
              inputProps={{ maxLength: 60 }}
            />
          </AnimatedItem>
          <AnimatedItem>
          <Box sx={{ px: 3, pb: 3 }}>
            <WizardFooter label="Siguiente" onClick={goNext} />
          </Box>
          </AnimatedItem>
        </AnimatedGroup>
      )}

      {/* Step 2: Review */}
      {step === 2 && (
        <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
          <AnimatedGroup sx={{ flex: 1, overflow: 'auto', px: 3, pt: 2, pb: 2, display: 'flex', flexDirection: 'column', gap: 2.5 }}>
            <AnimatedItem>
              <ReviewHeader />
            </AnimatedItem>

            <AnimatedItem>
              <ReviewSection label="FONDO">
                <ReviewInfoList>
                  <ReviewInfoRow label="Nombre" value={fund.name} />
                  {description.trim() && <ReviewInfoRow label="Descripción" value={description.trim()} />}
                </ReviewInfoList>
              </ReviewSection>
            </AnimatedItem>

            <AnimatedItem>
              <ReviewSection label="FECHA">
                <ReviewDateRow>
                  <DatePicker
                    value={customDate ? toDate(customDate) : new Date()}
                    onChange={(date) => setCustomDate(date ? fromDate(date) : null)}
                    slotProps={{ textField: { size: 'small', sx: { '& .MuiOutlinedInput-root': { borderRadius: 2 } } } }}
                  />
                </ReviewDateRow>
              </ReviewSection>
            </AnimatedItem>

            {/* Antes/después compacto: dos tiles en vez de dos cards gigantes. */}
            <AnimatedItem>
              <ReviewSection label="IMPACTO">
                <ReviewStatGrid>
                  <ReviewStat
                    label="Ahorros"
                    value={formatAmount(savingsARS + parsedAmount)}
                    sub={`antes ${formatAmount(savingsARS)} · +${formatAmount(parsedAmount)}`}
                    color="success"
                  />
                  <ReviewStat
                    label="Fondo"
                    value={formatAmount(fundBalance - parsedAmount)}
                    sub={`antes ${formatAmount(fundBalance)} · −${formatAmount(parsedAmount)}`}
                    color="error"
                  />
                </ReviewStatGrid>
              </ReviewSection>
            </AnimatedItem>
          </AnimatedGroup>

          <WizardFooter label="Confirmar retiro" loading={submitting} onClick={handleSubmit} color={theme.palette.error.main} />
        </Box>
      )}
    </WizardShell>
    </LocalizationProvider>
  );
};

export default WithdrawFundWizard;
