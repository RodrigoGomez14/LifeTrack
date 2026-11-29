import React, { useState } from 'react';
import {
  Box, Typography, IconButton, Button, Chip, alpha,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import CloseIcon from '@mui/icons-material/Close';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import BackspaceIcon from '@mui/icons-material/BackspaceOutlined';
import { useUserDataSlices } from '../../hooks/useUserDataSlices';
import { formatAmountStr } from '../../utils';
import { updateSavingsWithHistory } from '../../services/savings';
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
} from '../../design-system';

const TOTAL_STEPS = 2;
const keypadKeys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', ',', '0', 'backspace'];

// El review necesita el valor exacto, no la versión abreviada de formatAmount
// (ej. "$ 1.23M"), porque acá el usuario está corrigiendo un saldo puntual.
const formatExactAmount = (value) => {
  const number = Number(value);
  if (!Number.isFinite(number)) return '$ 0';
  return new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: 'ARS',
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(number).replace('ARS', '').trim();
};

const EditAvailableArsWizard = ({ onClose, onSuccess }) => {
  const theme = useTheme();
  const userData = useUserDataSlices('savings');
  const [step, setStep] = useState(0);
  const [amountStr, setAmountStr] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [savedSnapshot, setSavedSnapshot] = useState(null);

  const savingsARS = userData?.savings?.amountARS || 0;
  const parsedAmount = amountStr ? parseFloat(amountStr.replace(',', '.')) || 0 : 0;
  const delta = parsedAmount - savingsARS;
  const canAdvance = amountStr !== '' && delta !== 0;

  const handleSubmit = async () => {
    if (!canAdvance) return;
    setSubmitting(true);
    try {
      await updateSavingsWithHistory({
        currency: 'ARS',
        amount: delta,
        currentBalance: savingsARS,
        description: 'Ajuste manual de ARS disponibles',
        source: 'manualAdjustment',
      });
      setSavedSnapshot({
        previous: savingsARS,
        next: parsedAmount,
        delta,
      });
    } catch (err) {
      window.alert(err?.message || 'No se pudo actualizar el saldo. Reintentá.');
    }
    setSubmitting(false);
  };

  const goNext = () => {
    if (canAdvance) setStep(1);
  };
  const goBack = () => setStep(0);

  const { handleKeyPress } = useNumericKeypad({
    value: amountStr,
    onChange: setAmountStr,
    active: step === 0,
  });

  if (savedSnapshot) {
    const s = savedSnapshot;
    return (
      <WizardShell bare onClose={onClose}>
        <AnimatedSuccess color={theme.palette.info.main} title="¡Saldo actualizado!">
          <Typography variant="h4" sx={{ fontWeight: 700, color: 'info.main', mb: 0.5 }}>
            {formatExactAmount(s.next)}
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
            ARS disponibles
          </Typography>
          <Chip
            label={`Antes ${formatExactAmount(s.previous)}`}
            sx={{
              bgcolor: alpha(theme.palette.info.main, 0.1),
              color: 'info.main',
              fontWeight: 600,
              mb: 4,
            }}
          />
          <Button
            fullWidth
            variant="contained"
            size="large"
            onClick={onSuccess || onClose}
            sx={{
              maxWidth: 320,
              bgcolor: 'info.main',
              color: 'white',
              borderRadius: 999,
              py: 1.5,
              fontWeight: 600,
              textTransform: 'none',
              '&:hover': { bgcolor: theme.palette.info.dark },
            }}
          >
            Volver a Ahorros
          </Button>
        </AnimatedSuccess>
      </WizardShell>
    );
  }

  return (
    <WizardShell
      busy={submitting}
      bare
      onBack={step > 0 ? goBack : undefined}
      onClose={onClose}
      onEnter={() => {
        if (step === 0) goNext();
        else if (step === 1) handleSubmit();
      }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', px: 2, py: 1.5, borderBottom: `1px solid ${theme.palette.divider}` }}>
        {step > 0 ? (
          <IconButton onClick={goBack} size="small" aria-label="Volver">
            <ArrowBackIcon />
          </IconButton>
        ) : <Box sx={{ width: 36 }} />}
        <Typography variant="body2" sx={{ fontWeight: 600, flex: 1, textAlign: 'center' }}>
          Editar ARS disponibles
        </Typography>
        <IconButton onClick={onClose} size="small" aria-label="Cerrar" sx={{ color: 'text.secondary' }}>
          <CloseIcon />
        </IconButton>
      </Box>

      <WizardProgressDots total={TOTAL_STEPS} current={step} color={theme.palette.info.main} />

      {/* Step 0: saldo real */}
      {step === 0 && (
        <Box sx={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
          <AnimatedGroup sx={{ display: 'flex', flexDirection: 'column', gap: 2, flex: 1, minHeight: 0, overflowY: 'auto' }}>
            <AnimatedItem sx={{ flex: 1, display: 'flex' }}>
              <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', px: 3 }}>
                <Typography variant="caption" sx={{ fontWeight: 700, letterSpacing: 1.5, color: 'text.secondary' }}>
                  ARS DISPONIBLES REALES
                </Typography>
                <Typography variant="h3" sx={{ fontWeight: 800, color: theme.palette.info.main, mt: 1 }}>
                  {formatAmountStr(amountStr)}
                </Typography>
                <Typography variant="caption" color="text.secondary" sx={{ mt: 1 }}>
                  Valor actual: {formatExactAmount(savingsARS)}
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

          <WizardFooter
            label="Revisar"
            disabled={!canAdvance}
            onClick={goNext}
            color={theme.palette.info.main}
          />
        </Box>
      )}

      {/* Step 1: review */}
      {step === 1 && (
        <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
          <AnimatedGroup sx={{ flex: 1, overflow: 'auto', px: 3, pt: 2, pb: 2, display: 'flex', flexDirection: 'column', gap: 2.5 }}>
            <AnimatedItem>
              <ReviewHeader
                title="Confirmá el ajuste"
                subtitle="Así va a quedar tu saldo disponible"
              />
            </AnimatedItem>

            <AnimatedItem>
              <ReviewSection label="SALDO">
                <ReviewStatGrid>
                  <ReviewStat
                    label="Actual"
                    value={formatExactAmount(savingsARS)}
                    color="info"
                  />
                  <ReviewStat
                    label="Nuevo"
                    value={formatExactAmount(parsedAmount)}
                    color="success"
                  />
                </ReviewStatGrid>
              </ReviewSection>
            </AnimatedItem>

            <AnimatedItem>
              <ReviewSection label="DIFERENCIA">
                <ReviewInfoList>
                  <ReviewInfoRow
                    label="Ajuste"
                    value={`${delta > 0 ? '+' : '−'}${formatExactAmount(Math.abs(delta))}`}
                    color={delta > 0 ? 'success.main' : 'error.main'}
                  />
                  <ReviewInfoRow label="Campo" value="ARS disponibles" />
                </ReviewInfoList>
              </ReviewSection>
            </AnimatedItem>

            <AnimatedItem>
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', textAlign: 'center' }}>
                Solo cambia el saldo fuera de fondos. Queda registrado como ajuste manual en el historial.
              </Typography>
            </AnimatedItem>
          </AnimatedGroup>

          <WizardFooter
            label="Guardar saldo"
            loading={submitting}
            disabled={!canAdvance}
            onClick={handleSubmit}
            color={theme.palette.info.main}
          />
        </Box>
      )}
    </WizardShell>
  );
};

export default EditAvailableArsWizard;
