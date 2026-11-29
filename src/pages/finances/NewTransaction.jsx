import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  Box,
  Typography,
  IconButton,
  Button,
  Chip,
  TextField,
  Grid,
  Card,
  CardContent,
  ToggleButton,
  ToggleButtonGroup,
  Snackbar,
  Alert,
  CircularProgress,
  Tooltip,
  alpha,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import CloseIcon from '@mui/icons-material/Close';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import BackspaceIcon from '@mui/icons-material/BackspaceOutlined';
import AccountBalanceWalletIcon from '@mui/icons-material/AccountBalanceWallet';
import CreditCardIcon from '@mui/icons-material/CreditCard';
import LocalGroceryStoreIcon from '@mui/icons-material/LocalGroceryStore';
import CommuteIcon from '@mui/icons-material/Commute';
import DirectionsCarIcon from '@mui/icons-material/DirectionsCar';
import RestaurantIcon from '@mui/icons-material/Restaurant';
import HomeIcon from '@mui/icons-material/Home';
import LocalFloristIcon from '@mui/icons-material/LocalFlorist';
import CannabisIcon from '../../components/icons/CannabisIcon';
import LightbulbIcon from '@mui/icons-material/Lightbulb';
import SportsEsportsIcon from '@mui/icons-material/SportsEsports';
import FlightIcon from '@mui/icons-material/Flight';
import SchoolIcon from '@mui/icons-material/School';
import LocalHospitalIcon from '@mui/icons-material/LocalHospital';
import WorkIcon from '@mui/icons-material/Work';
import LaptopIcon from '@mui/icons-material/Laptop';
import PeopleIcon from '@mui/icons-material/People';
import FavoriteIcon from '@mui/icons-material/Favorite';
import MoreHorizIcon from '@mui/icons-material/MoreHoriz';
import MicNoneOutlinedIcon from '@mui/icons-material/MicNoneOutlined';
import StopCircleOutlinedIcon from '@mui/icons-material/StopCircleOutlined';
import ReplayIcon from '@mui/icons-material/Replay';
import { AdapterDateFns } from '@mui/x-date-pickers/AdapterDateFns';
import { LocalizationProvider, DatePicker } from '@mui/x-date-pickers';
import { es } from 'date-fns/locale';

import { useStore } from '../../store';
import { useUserDataSlices } from '../../hooks/useUserDataSlices';
import { addCashTransaction, addCardPurchase } from '../../services/finances';
import { addMonthsClamped, splitInstallments } from '../../components/finances/installmentHelpers';
import { formatAmount, getDate } from '../../utils';
import { selectableProps } from '../../utils/keyboard';
import WizardShell from '../../components/shared/WizardShell';
import { useNumericKeypad } from '../../hooks/useNumericKeypad';
import { useVoiceRecorder } from '../../hooks/useVoiceRecorder';
import { AnimatedGroup, AnimatedItem, AnimatedStep, AnimatedSuccess, ReviewHeader, ReviewSection, ReviewStat, ReviewInfoList, ReviewInfoRow, ReviewDateRow } from '../../design-system';

// ── Helpers a nivel módulo ──────────────────────────────────────────────────

const EXPENSE_CATEGORIES = [
  'Supermercado', 'Auto', 'Entretenimiento, salidas y comida',
  'Hogar y servicios', 'Indoor y porro', 'Lilo',
  'Salud', 'Transporte', 'Extras',
].map((name) => ({ name }));

const INCOME_CATEGORIES = [
  'Sueldo', 'Camila', 'Extras',
].map((name) => ({ name }));

// El grid de categorías es de 3 columnas fijas (xs={4}); las flechas verticales
// saltan de a una fila.
const CATEGORY_COLUMNS = 3;

const CATEGORY_ICONS = {
  Supermercado: LocalGroceryStoreIcon, Transporte: CommuteIcon, Auto: DirectionsCarIcon,
  Salidas: RestaurantIcon, Indoor: LocalFloristIcon, Porro: LightbulbIcon,
  Hogar: HomeIcon, Entretenimiento: SportsEsportsIcon, Viajes: FlightIcon,
  Educacion: SchoolIcon, Salud: LocalHospitalIcon, Extras: MoreHorizIcon,
  Sueldo: WorkIcon, Freelance: LaptopIcon, Camila: PeopleIcon,
  'Entretenimiento, salidas y comida': RestaurantIcon,
  'Hogar y servicios': HomeIcon,
  'Indoor y porro': CannabisIcon,
  Lilo: FavoriteIcon,
};

const renderCategoryIcon = (name, props = {}) => {
  const IconComp = CATEGORY_ICONS[name] || MoreHorizIcon;
  return <IconComp {...props} />;
};

const formatAmountDisplay = (raw, currency, type) => {
  if (!raw || raw === '0') return type === 'expense' ? '−$ 0' : '+$ 0';
  const parts = raw.split(',');
  const integerPart = parts[0] || '0';
  const decimalPart = parts[1];
  const withThousands = integerPart.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const formatted = decimalPart !== undefined ? `${withThousands},${decimalPart}` : withThousands;
  const sign = type === 'expense' ? '−' : '+';
  const symbol = currency === 'ARS' ? '$' : 'USD';
  return `${sign}${symbol} ${formatted}`;
};

const parseAmount = (raw) => {
  if (!raw) return 0;
  const normalized = raw.replace(/\./g, '').replace(',', '.');
  const n = parseFloat(normalized);
  return isNaN(n) ? 0 : n;
};

// Número que devuelve el dictado -> string que entiende el numpad.
// Sin separador de miles: el display se encarga de formatearlo.
const formatAmountFromNumber = (value) => {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return '';
  const [int, dec] = n.toFixed(2).split('.');
  return dec === '00' ? int : `${int},${dec}`;
};

const formatARS = (n) => `$ ${n.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const formatUSD = (n) => `USD ${n.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

// ── Helpers para DatePicker ──────────────────────────────────────────────────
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

// DD/MM/YYYY → Date object
const parseDateStr = (dateStr) => {
  const parts = dateStr.split('/').map(Number);
  return new Date(parts[2], parts[1] - 1, parts[0]);
};

// ── Componente ──────────────────────────────────────────────────────────────

const INSTALLMENT_OPTIONS = [1, 2, 3, 6, 9, 12];

const NewTransaction = ({ type: propType }) => {
  const location = useLocation();
  const initialType = location.state?.type || propType || 'expense';
  const theme = useTheme();
  const navigate = useNavigate();
  const userData = useUserDataSlices('creditCards', 'savings');
  const dollarRate = useStore((s) => s.dollarRate);

  // Wizard state
  const [step, setStep] = useState(1);
  const [type, setType] = useState(initialType);
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState('ARS');
  const [category, setCategory] = useState('');
  const [focusedCategory, setFocusedCategory] = useState('');
  const [description, setDescription] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [selectedCard, setSelectedCard] = useState('');
  const [installments, setInstallments] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [savedSnapshot, setSavedSnapshot] = useState(null);
  const [error, setError] = useState('');
  const [customDate, setCustomDate] = useState(null);
  const [voiceOriginalText, setVoiceOriginalText] = useState('');

  // Ref para evitar re-autoavance al volver atrás con misma categoría sin subcategorías
  const lastAutoAdvanceCat = useRef('');

  const typeColor = type === 'expense' ? theme.palette.error.main : theme.palette.success.main;
  const typeColorBg = type === 'expense' ? theme.palette.error.dark : theme.palette.success.dark;

  // El paso de cuotas solo existe para gastos con tarjeta. Con efectivo (o
  // ingresos) se salta directo de "Descripción y pago" a la revisión.
  const hasInstallmentStep = type === 'expense' && paymentMethod === 'creditCard';
  const totalSteps = hasInstallmentStep ? 5 : 4;
  const isReviewStep = step === totalSteps;

  const availableCards = useMemo(() => {
    const cards = userData?.creditCards;
    if (!cards) return [];
    return Object.keys(cards).filter((k) => k !== 'transactions').map((id) => ({ id, ...cards[id] }));
  }, [userData]);

  const categoriesByType = useMemo(() => ({
    expense: EXPENSE_CATEGORIES,
    income: INCOME_CATEGORIES,
  }), []);

  // El dictado usa exactamente las categorías del wizard: la función arma el
  // prompt con esta lista y devuelve una categoría válida.
  const voiceCategories = useMemo(() => ({
    expense: EXPENSE_CATEGORIES.map((cat) => cat.name),
    income: INCOME_CATEGORIES.map((cat) => cat.name),
  }), []);

  const handleVoiceResult = useCallback((result) => {
    const nextType = (result?.tipo === 'income' || result?.tipo === 'ingreso') ? 'income' : 'expense';
    const amountValue = formatAmountFromNumber(result?.monto);
    if (!amountValue) {
      setError('No pude interpretar el monto del audio.');
      return;
    }

    const list = nextType === 'expense' ? EXPENSE_CATEGORIES : INCOME_CATEGORIES;
    const nextCategory = list.some((cat) => cat.name === result?.categoria)
      ? result.categoria
      : 'Extras';

    setType(nextType);
    setAmount(amountValue);
    setCurrency('ARS');
    setCategory(nextCategory);
    setDescription(typeof result?.descripcion === 'string' ? result.descripcion.slice(0, 120) : '');
    setPaymentMethod('cash');
    setSelectedCard('');
    setInstallments(1);
    setCustomDate(typeof result?.fecha === 'string' && result.fecha ? result.fecha : null);
    setVoiceOriginalText(typeof result?.transcripcion === 'string' ? result.transcripcion.slice(0, 1000) : '');
    setError('');
    lastAutoAdvanceCat.current = nextCategory;
    // El dictado siempre es efectivo/ARS: la revisión es el paso 4.
    setStep(4);
  }, []);

  const handleVoiceError = useCallback((message) => {
    setError(message == null ? 'No pude interpretar el audio.' : message);
  }, []);

  const voice = useVoiceRecorder({
    onResult: handleVoiceResult,
    onError: handleVoiceError,
    categories: voiceCategories,
  });
  const voiceBusy = voice.isRecording || voice.isProcessing;

  const currentCategories = useMemo(() => categoriesByType[type] || [], [categoriesByType, type]);

  // ── Navegación con flechas en el grid de categorías ───────────────────────
  // Se mueve el foco real entre las Cards: las flechas sólo navegan y Enter
  // elige la categoría enfocada (la activación la resuelve `selectableProps`).
  const categoryRefs = useRef([]);

  const focusCategory = useCallback((index) => {
    const cards = categoryRefs.current.slice(0, currentCategories.length);
    if (cards.length === 0) return;
    const clamped = Math.max(0, Math.min(index, cards.length - 1));
    cards[clamped]?.focus();
  }, [currentCategories]);

  // Al entrar al paso, el foco arranca en la categoría ya elegida (al volver
  // atrás) o en la primera, así las flechas funcionan sin tener que tabular.
  useEffect(() => {
    if (step !== 2) return undefined;
    const selectedIndex = currentCategories.findIndex((cat) => cat.name === category);
    const raf = requestAnimationFrame(() => focusCategory(selectedIndex >= 0 ? selectedIndex : 0));
    return () => cancelAnimationFrame(raf);
  }, [step, category, currentCategories, focusCategory]);

  const handleCategoryKeyDown = (event) => {
    // No pisamos atajos del navegador (Alt/Cmd+← = atrás, etc.).
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const deltas = {
      ArrowLeft: -1,
      ArrowRight: 1,
      ArrowUp: -CATEGORY_COLUMNS,
      ArrowDown: CATEGORY_COLUMNS,
    };
    const delta = deltas[event.key];
    if (!delta) return;
    const cards = categoryRefs.current.slice(0, currentCategories.length);
    const currentIndex = cards.indexOf(document.activeElement);
    if (currentIndex === -1) return;
    const nextIndex = currentIndex + delta;
    if (nextIndex < 0 || nextIndex >= cards.length) return;
    event.preventDefault();
    focusCategory(nextIndex);
  };

  const parsedAmount = parseAmount(amount);
  const rate = dollarRate?.venta || 1;
  const amountInARS = currency === 'ARS' ? parsedAmount : 0;
  const amountInUSD = currency === 'USD' ? parsedAmount : parsedAmount / rate;
  const equivalentText = currency === 'ARS'
    ? `= ${formatUSD(amountInUSD)} · TC ${formatARS(rate).replace('$ ', '')}`
    : (parsedAmount > 0 ? formatUSD(amountInUSD) : '\u00A0');

  const currentSavingsARS = userData?.savings?.amountARS || 0;
  const currentSavingsUSD = userData?.savings?.amountUSD || 0;
  const isImmediateDeduction = type === 'income' || paymentMethod === 'cash';
  const sign = type === 'expense' ? -1 : 1;
  const savingsAfterARS = isImmediateDeduction && currency === 'ARS' ? currentSavingsARS + sign * parsedAmount : currentSavingsARS;
  const savingsAfterUSD = isImmediateDeduction && currency === 'USD' ? currentSavingsUSD + sign * parsedAmount : currentSavingsUSD;

  // ── Auto-avance en step 2: elegir categoría ya envía a step 3 ─────────────
  useEffect(() => {
    if (step === 2 && category && category !== lastAutoAdvanceCat.current) {
      lastAutoAdvanceCat.current = category;
      const timer = setTimeout(() => setStep(3), 200);
      return () => clearTimeout(timer);
    }
  }, [step, category]);

  // Resetear categoría cuando cambia el tipo
  const handleTypeChange = (e, v) => {
    if (!v) return;
    setType(v);
    setCategory('');
    setFocusedCategory('');
    setVoiceOriginalText('');
    lastAutoAdvanceCat.current = '';
    if (v === 'income') setPaymentMethod('cash');
  };

  // ── Navegación ────────────────────────────────────────────────────────────
  const goNext = () => setStep((s) => Math.min(s + 1, totalSteps));
  const goBack = () => {
    setStep((s) => Math.max(s - 1, 1));
  };
  const handleClose = () => navigate(-1);

  // Validaciones
  const canStep1 = parsedAmount > 0;

  const { handleKeyPress } = useNumericKeypad({
    value: amount,
    onChange: setAmount,
    active: step === 1 && !voiceBusy,
  });
  // Step 3 → 4: para gastos requiere método de pago válido; para ingresos siempre true
  const canStep3 = type === 'income' || (paymentMethod === 'cash' || (paymentMethod === 'creditCard' && !!selectedCard));

  // ── Submit ────────────────────────────────────────────────────────────────
  const handleSubmit = async () => {
    if (submitting) return;
    setSubmitting(true);
    setError('');
    const transactionDate = customDate || getDate();
    const voiceMeta = voiceOriginalText
      ? { originalText: voiceOriginalText, source: 'voice', inputType: 'voice' }
      : {};
    try {
      if (type === 'expense') {
        if (paymentMethod === 'cash') {
          await addCashTransaction({
            type: 'expense',
            transaction: {
              amount: amountInARS,
              amountUSD: amountInUSD,
              category,
              date: transactionDate,
              description,
              currency,
              valorUSD: rate,
              paymentMethod: 'cash',
              ...voiceMeta,
            },
            currency,
            delta: -parsedAmount,
            currentBalance: currency === 'ARS' ? currentSavingsARS : currentSavingsUSD,
            historyDescription: description || `Gasto ${category}`,
          });
        } else {
          const installmentAmountsARS = splitInstallments(amountInARS, installments);
          const installmentAmountsUSD = splitInstallments(amountInUSD, installments);
          const baseDate = parseDateStr(transactionDate);
          const transactions = [];

          for (let i = 0; i < installments; i++) {
            const d = addMonthsClamped(baseDate, i);
            const formattedDate = `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`;
            transactions.push({
              amount: installmentAmountsARS[i], amountUSD: installmentAmountsUSD[i],
              category, date: formattedDate, currency,
              description,
              valorUSD: rate, paymentMethod: 'creditCard', cardId: selectedCard,
              installments, currentInstallment: i + 1,
              ...(i === 0 ? voiceMeta : {}),
            });
          }

          await addCardPurchase({ cardId: selectedCard, transactions });
        }
      } else {
        await addCashTransaction({
          type: 'income',
          transaction: {
            amount: amountInARS,
            amountUSD: amountInUSD,
            category,
            date: transactionDate,
            description,
            currency,
            valorUSD: rate,
            ...voiceMeta,
          },
          currency,
          delta: parsedAmount,
          currentBalance: currency === 'ARS' ? currentSavingsARS : currentSavingsUSD,
          historyDescription: description || `Ingreso ${category}`,
        });
      }

      setSavedSnapshot({ savingsAfterARS, savingsAfterUSD, amountText: formatAmountDisplay(amount, currency, type), category, type, isImmediateDeduction });
      setStep(totalSteps + 1); // éxito
    } catch (err) {
      setError(err?.message || 'Error al guardar. Reintentá.');
    } finally {
      setSubmitting(false);
    }
  };

  // ── Reset para "Cargar otro" ──────────────────────────────────────────────
  const handleLoadAnother = () => {
    setStep(1);
    setAmount('');
    setCategory('');
    setFocusedCategory('');
    setCurrency('ARS');
    setDescription('');
    setPaymentMethod('cash');
    setInstallments(1);
    setCustomDate(null);
    setVoiceOriginalText('');
    lastAutoAdvanceCat.current = '';
    setSavedSnapshot(null);
  };

  // ── UI: barra superior + dots ─────────────────────────────────────────────
  const renderHeader = (showBack, title) => (
    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', px: 2, py: 1.5, borderBottom: `1px solid ${theme.palette.divider}` }}>
      {showBack ? (
        <IconButton onClick={goBack} size="small"><ArrowBackIcon fontSize="small" /></IconButton>
      ) : (
        <Box sx={{ width: 36 }} />
      )}
      <Typography variant="body2" sx={{ fontWeight: 600, letterSpacing: 0.3 }}>
        {title}
      </Typography>
      <IconButton onClick={handleClose} size="small" sx={{ color: 'text.secondary' }}><CloseIcon /></IconButton>
    </Box>
  );

  const renderProgressDots = (activeStep) => (
    <Box sx={{ display: 'flex', justifyContent: 'center', gap: 1, pt: 1.5, pb: 2 }}>
      {Array.from({ length: totalSteps }, (_, i) => i + 1).map((n) => (
        <Box key={n} sx={{ width: n === activeStep ? 20 : 8, height: 4, borderRadius: 2, bgcolor: n <= step ? typeColor : alpha(theme.palette.text.primary, 0.15), transition: 'all 0.2s' }} />
      ))}
    </Box>
  );

  // Botón de acción con color del tipo
  const renderActionButton = (label, onClick, disabled = false, loading = false) => (
    <Button fullWidth variant="contained" size="large" disabled={disabled || loading} onClick={onClick}
      sx={{ bgcolor: typeColor, color: 'white', borderRadius: 999, py: 1.5, fontWeight: 600, textTransform: 'none', fontSize: '1rem',
        '&:hover': { bgcolor: typeColorBg }, '&.Mui-disabled': { bgcolor: alpha(typeColor, 0.3), color: 'white' } }}>
      {loading ? 'Guardando...' : label}
    </Button>
  );

  // ── STEP 1: Monto ─────────────────────────────────────────────────────────
  const renderStep1 = () => (
    <Box sx={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
      {renderHeader(false, 'Nuevo')}
      {renderProgressDots(1)}

      {/* El contenido puede scrollear si la pantalla es baja; el botón de acción
          queda siempre visible y fuera del área del home indicator. */}
      <Box sx={{ flex: 1, minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column' }}>
      <AnimatedGroup sx={{ display: 'flex', flexDirection: 'column', gap: 2, flex: 1 }}>
        {/* Type toggle */}
        <AnimatedItem>
          <Box sx={{ px: 3 }}>
            <ToggleButtonGroup value={type} exclusive onChange={handleTypeChange} fullWidth
          sx={{
            '& .MuiToggleButton-root': { border: `1px solid ${theme.palette.divider}`, color: 'text.secondary', fontWeight: 600, textTransform: 'none', py: 1.2 },
            '& .MuiToggleButton-root.Mui-selected[value="expense"]': { bgcolor: theme.palette.error.main, color: 'white', '&:hover': { bgcolor: theme.palette.error.dark } },
            '& .MuiToggleButton-root.Mui-selected[value="income"]': { bgcolor: theme.palette.success.main, color: 'white', '&:hover': { bgcolor: theme.palette.success.dark } },
          }}>
          <ToggleButton value="expense" disabled={voiceBusy} data-wizard-list-item="">Gasto</ToggleButton>
          <ToggleButton value="income" disabled={voiceBusy} data-wizard-list-item="">Ingreso</ToggleButton>
          </ToggleButtonGroup>
        </Box>
        </AnimatedItem>

        {/* Amount display */}
        <AnimatedItem sx={{ flex: 1, display: 'flex' }}>
          <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', px: 3 }}>
            <Typography variant="caption" sx={{ fontWeight: 700, letterSpacing: 1.5, color: 'text.secondary' }}>MONTO</Typography>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 0.5, mt: 1 }}>
              <Typography variant="h2" sx={{ fontWeight: 700, color: typeColor, fontSize: { xs: '2.5rem', sm: '3.5rem' }, textAlign: 'center', wordBreak: 'break-all' }}>
                {formatAmountDisplay(amount, currency, type)}
              </Typography>
              {parsedAmount <= 0 && (
                voice.isProcessing ? (
                  <CircularProgress size={26} sx={{ ml: 0.5 }} />
                ) : (
                  <Tooltip title={voice.isRecording ? 'Detener grabación' : 'Dictar movimiento'}>
                    <IconButton
                      onClick={voice.toggle}
                      disabled={submitting}
                      aria-label={voice.isRecording ? 'Detener grabación' : 'Dictar movimiento'}
                      sx={{
                        ml: 0.5,
                        color: voice.isRecording ? 'error.main' : 'text.secondary',
                        animation: voice.isRecording ? 'voicePulse 1.2s infinite' : 'none',
                        '@keyframes voicePulse': {
                          '0%, 100%': { opacity: 1 },
                          '50%': { opacity: 0.35 },
                        },
                      }}
                    >
                      {voice.isRecording ? <StopCircleOutlinedIcon /> : <MicNoneOutlinedIcon />}
                    </IconButton>
                  </Tooltip>
                )
              )}
            </Box>

        <ToggleButtonGroup value={currency} exclusive onChange={(_e, v) => v && setCurrency(v)}
          sx={{
            mt: 2, gap: 1, '& .MuiToggleButton-root': { border: `1px solid ${theme.palette.divider}`, borderRadius: 999, px: 3, py: 0.75, textTransform: 'none', fontWeight: 600 },
            '& .MuiToggleButton-root.Mui-selected': { bgcolor: alpha(typeColor, 0.1), color: typeColor, borderColor: typeColor },
          }}>
          <ToggleButton value="ARS" disabled={voiceBusy} data-wizard-list-item="">ARS</ToggleButton>
          <ToggleButton value="USD" disabled={voiceBusy} data-wizard-list-item="">USD</ToggleButton>
        </ToggleButtonGroup>

          {voice.isRecording ? (
            <Typography variant="body2" sx={{ mt: 1.5, color: 'error.main', fontWeight: 600 }}>
              ● Grabando {voice.seconds}s · tocá para detener
            </Typography>
          ) : voice.isProcessing ? (
            <Typography variant="body2" color="text.secondary" sx={{ mt: 1.5 }}>
              Interpretando audio…
            </Typography>
          ) : (
            <Typography variant="body2" color="text.secondary" sx={{ mt: 1.5 }}>
              {parsedAmount > 0 ? equivalentText : '\u00A0'}
            </Typography>
          )}
        </Box>
        </AnimatedItem>

        {/* Numpad */}
        <AnimatedItem>
          <Box sx={{ px: 3, pb: 2 }}>
            <Grid container spacing={1}>
          {['1', '2', '3', '4', '5', '6', '7', '8', '9', ',', '0', 'backspace'].map((key) => (
            <Grid item xs={4} key={key}>
              <Button fullWidth onClick={() => handleKeyPress(key)} disabled={voiceBusy}
                sx={{ height: 'clamp(48px, 7.2vh, 72px)', py: 0, fontSize: '1.5rem', color: 'text.primary', fontWeight: 500, '&:hover': { bgcolor: alpha(theme.palette.action.hover, 0.4) } }}>
                {key === 'backspace' ? <BackspaceIcon /> : key}
              </Button>
            </Grid>
          ))}
        </Grid>
        </Box>
        </AnimatedItem>

        {/* Debug de audio: escuchar la última grabación y reintentar sin grabar de nuevo */}
        {voice.audioUrl && !voice.isRecording && !voice.isProcessing && (
          <AnimatedItem>
            <Box sx={{ px: 3 }}>
              <Typography variant="caption" sx={{ fontWeight: 700, letterSpacing: 1, color: 'text.secondary', display: 'block', mb: 1 }}>
                AUDIO GRABADO
              </Typography>
              <audio controls src={voice.audioUrl} style={{ width: '100%', height: 36 }} />
              <Button
                size="small"
                startIcon={<ReplayIcon />}
                onClick={voice.retry}
                sx={{ mt: 1, textTransform: 'none' }}
              >
                Volver a interpretar
              </Button>
            </Box>
          </AnimatedItem>
        )}
      </AnimatedGroup>
      </Box>

      <Box sx={{ px: 3, pb: 3, pt: 1, flexShrink: 0 }}>
        {renderActionButton('Siguiente →', goNext, !canStep1 || voiceBusy)}
      </Box>
    </Box>
  );

  // ── STEP 2: Categoría ─────────────────────────────────────────────────────
  const renderStep2 = () => (
    <Box sx={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
      {renderHeader(true, 'Categoría')}

      <Box sx={{ flex: 1, minHeight: 0, px: 3, overflowY: 'auto', pb: 2 }}>
        {renderProgressDots(2)}

        <Typography variant="caption" sx={{ fontWeight: 700, letterSpacing: 1, color: 'text.secondary', display: 'block', mb: 1 }}>CATEGORÍA</Typography>
        {currentCategories.length === 0 ? (
          <Typography variant="body2" color="text.secondary" sx={{ textAlign: 'center', py: 3 }}>Aún no tenés categorías en tu historial.</Typography>
        ) : (
          <Grid container spacing={1} component={AnimatedGroup} onKeyDown={handleCategoryKeyDown}>
            {currentCategories.map((cat, index) => {
              const isSelected = category === cat.name;
              // El resaltado sigue al foco (navegación con flechas), no a la
              // categoría ya elegida: así no quedan dos cards marcadas.
              const isFocused = focusedCategory === cat.name;
              return (
                <Grid item xs={4} key={cat.name} component={AnimatedItem}>
                  <Card elevation={0}
                    ref={(el) => { categoryRefs.current[index] = el; }}
                    {...selectableProps({
                      role: 'radio',
                      selected: isSelected,
                      // Si ya estaba elegida (se volvió atrás), Enter avanza en
                      // lugar de re-seleccionar: sin esto el foco quedaría en la
                      // card y no habría forma de confirmar sin cambiar categoría.
                      onActivate: () => (isSelected ? goNext() : setCategory(cat.name)),
                      label: cat.name,
                    })}
                    onFocus={() => setFocusedCategory(cat.name)}
                    onBlur={() => setFocusedCategory((prev) => (prev === cat.name ? '' : prev))}
                    sx={{ cursor: 'pointer', border: `1.5px solid ${isFocused ? typeColor : theme.palette.divider}`, bgcolor: isFocused ? alpha(typeColor, 0.06) : 'transparent', borderRadius: 2, transition: 'all 0.15s',
                      // El foco se marca con el borde y el icono en color del tipo;
                      // sin el outline global para no sumar un segundo borde.
                      '&[data-wizard-selectable]:focus-visible': { outline: 'none' },
                      '&:hover': { borderColor: typeColor } }}>
                    <CardContent sx={{ p: 1.5, textAlign: 'center', '&:last-child': { pb: 1.5 } }}>
                      {renderCategoryIcon(cat.name, { sx: { fontSize: 24, color: isFocused ? typeColor : 'text.secondary' } })}
                      <Typography variant="caption" sx={{ display: 'block', mt: 0.5, fontWeight: isFocused ? 600 : 500, color: isFocused ? typeColor : 'text.primary', fontSize: '0.72rem' }}>{cat.name}</Typography>
                    </CardContent>
                  </Card>
                </Grid>
              );
            })}
          </Grid>
        )}
      </Box>
    </Box>
  );

  // ── STEP 3: Descripción + Método de pago ──────────────────────────────────
  const renderStep3 = () => (
    <Box sx={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
      {renderHeader(true, type === 'expense' ? 'Descripción y pago' : 'Descripción')}

      <Box sx={{ flex: 1, minHeight: 0, px: 3, overflowY: 'auto', pb: 2 }}>
        {renderProgressDots(3)}

        {/* Descripción (opcional) */}
        <Box sx={{ mb: type === 'expense' ? 2.5 : 0 }}>
          <Typography variant="caption" sx={{ fontWeight: 700, letterSpacing: 1, color: 'text.secondary', display: 'block', mb: 1 }}>DESCRIPCIÓN</Typography>
          <TextField fullWidth multiline rows={2} value={description} autoFocus
            onChange={(e) => {
              if (e.target.value.length <= 120) setDescription(e.target.value);
            }}
            placeholder={type === 'expense' ? 'Ej: Compra semanal Coto' : 'Ej: Sueldo de enero'}
            sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }} />
          <Typography variant="caption" sx={{ display: 'block', textAlign: 'right', mt: 0.5, color: description.length >= 120 ? 'error.main' : 'text.secondary', fontWeight: description.length >= 120 ? 600 : 400 }}>
            {description.length}/120
          </Typography>
        </Box>

        {/* Método de pago (solo gastos) */}
        {type === 'expense' && (
          <AnimatedGroup>
            <AnimatedItem>
              <Typography variant="caption" sx={{ fontWeight: 700, letterSpacing: 1, color: 'text.secondary', display: 'block', mb: 1 }}>MÉTODO DE PAGO</Typography>
            </AnimatedItem>

            <AnimatedItem><Card elevation={0} {...selectableProps({ role: 'radio', selected: paymentMethod === 'cash', onActivate: () => setPaymentMethod('cash'), label: 'Efectivo' })}
              sx={{ cursor: 'pointer', border: `1.5px solid ${paymentMethod === 'cash' ? typeColor : theme.palette.divider}`, bgcolor: paymentMethod === 'cash' ? alpha(typeColor, 0.06) : 'transparent', borderRadius: 2, mb: 1, '&:hover': { borderColor: typeColor } }}>
              <CardContent sx={{ p: 1.5, '&:last-child': { pb: 1.5 }, display: 'flex', alignItems: 'center', gap: 1.5 }}>
                <AccountBalanceWalletIcon sx={{ color: paymentMethod === 'cash' ? typeColor : 'text.secondary', fontSize: 20 }} />
                <Box><Typography variant="body2" sx={{ fontWeight: 600 }}>Efectivo</Typography><Typography variant="caption" color="text.secondary">Pesos en mano</Typography></Box>
              </CardContent>
            </Card></AnimatedItem>

            {availableCards.map((card) => {
              const isSel = paymentMethod === 'creditCard' && selectedCard === card.id;
              return (
                <AnimatedItem key={card.id}><Card key={card.id} elevation={0} {...selectableProps({ role: 'radio', selected: isSel, onActivate: () => { setPaymentMethod('creditCard'); setSelectedCard(card.id); setStep(4); }, label: card.name })}
                  sx={{ cursor: 'pointer', border: `1.5px solid ${isSel ? typeColor : theme.palette.divider}`, bgcolor: isSel ? alpha(typeColor, 0.06) : 'transparent', borderRadius: 2, mb: 1, '&:hover': { borderColor: typeColor } }}>
                  <CardContent sx={{ p: 1.5, '&:last-child': { pb: 1.5 }, display: 'flex', alignItems: 'center', gap: 1.5 }}>
                    <CreditCardIcon sx={{ color: isSel ? typeColor : 'text.secondary', fontSize: 20 }} />
                    <Box><Typography variant="body2" sx={{ fontWeight: 600 }}>{card.name}</Typography><Typography variant="caption" color="text.secondary">**** {card.lastFourDigits}</Typography></Box>
                  </CardContent>
                </Card></AnimatedItem>
              );
            })}
          </AnimatedGroup>
        )}
      </Box>

      <AnimatedItem sx={{ flexShrink: 0 }}>
        <Box sx={{ px: 3, pb: 3, pt: 1 }}>
          {renderActionButton(hasInstallmentStep ? 'Elegir cuotas →' : 'Revisar', goNext, !canStep3)}
        </Box>
      </AnimatedItem>
    </Box>
  );

  // ── STEP 4 (solo TC): Cuotas ──────────────────────────────────────────────
  const renderInstallmentsStep = () => {
    const card = availableCards.find((c) => c.id === selectedCard);

    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
        {renderHeader(true, 'Cuotas')}

        <Box sx={{ flex: 1, minHeight: 0, px: 3, overflowY: 'auto', pb: 2 }}>
          {renderProgressDots(4)}

          {card && (
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
              {card.name} **** {card.lastFourDigits}
            </Typography>
          )}

          <Typography variant="caption" sx={{ fontWeight: 700, letterSpacing: 1, color: 'text.secondary', display: 'block', mb: 1 }}>
            CUOTAS
          </Typography>
          <Grid container spacing={1} component={AnimatedGroup}>
            {INSTALLMENT_OPTIONS.map((n) => {
              const isSel = installments === n;
              return (
                <Grid item xs={4} key={n} component={AnimatedItem}>
                  <Card elevation={0} {...selectableProps({ role: 'radio', selected: isSel, onActivate: () => { setInstallments(n); setStep(5); }, label: n === 1 ? '1 pago' : `${n} cuotas` })}
                    sx={{ cursor: 'pointer', border: `1.5px solid ${isSel ? typeColor : theme.palette.divider}`, bgcolor: isSel ? alpha(typeColor, 0.06) : 'transparent', borderRadius: 2, '&:hover': { borderColor: typeColor } }}>
                    <CardContent sx={{ p: 1.5, textAlign: 'center', '&:last-child': { pb: 1.5 } }}>
                      <Typography variant="body1" sx={{ fontWeight: 700, color: isSel ? typeColor : 'text.primary', fontSize: '1.1rem' }}>
                        {n}x
                      </Typography>
                    </CardContent>
                  </Card>
                </Grid>
              );
            })}
          </Grid>
        </Box>

        <Box sx={{ px: 3, pb: 3, pt: 1, flexShrink: 0 }}>
          {renderActionButton('Revisar', goNext)}
        </Box>
      </Box>
    );
  };

  // ── STEP 4/5: Confirmar ───────────────────────────────────────────────────
  const renderStep4 = () => {
    const methodLabel = type === 'expense'
      ? paymentMethod === 'cash' ? `Efectivo (${currency})`
        : (() => { const c = availableCards.find((x) => x.id === selectedCard); return c ? `${c.name} **** ${c.lastFourDigits}` : 'Tarjeta'; })()
      : `Ingreso (${currency})`;
    const deltaText = type === 'expense'
      ? (currency === 'ARS' ? `−${formatAmount(parsedAmount)}` : `−${formatAmount(parsedAmount, true)}`)
      : (currency === 'ARS' ? `+${formatAmount(parsedAmount)}` : `+${formatAmount(parsedAmount, true)}`);
    const perInstallment = currency === 'ARS' ? amountInARS / installments : amountInUSD / installments;
    const showInstallments = type === 'expense' && paymentMethod === 'creditCard' && installments > 1;
    const installmentText = currency === 'ARS'
      ? `${installments} x ${formatARS(perInstallment)}`
      : `${installments} x ${formatUSD(perInstallment)}`;
    const totalText = currency === 'ARS' ? formatARS(parsedAmount) : formatUSD(parsedAmount);

    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
        {renderHeader(true, 'Confirmar')}

        <Box sx={{ flex: 1, minHeight: 0, px: 3, pb: 2, overflowY: 'auto' }}>
          {renderProgressDots(totalSteps)}

          <Box sx={{ mb: 2.5 }}>
            <ReviewHeader />
          </Box>

          <AnimatedGroup sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
            <AnimatedItem>
              <ReviewSection label={showInstallments ? 'VALOR POR CUOTA' : 'TOTAL'}>
                <ReviewStat
                  label={showInstallments ? 'Por cuota' : 'Total a registrar'}
                  value={showInstallments ? installmentText : formatAmountDisplay(amount, currency, type)}
                  sub={showInstallments
                    ? `Total ${totalText}`
                    : currency === 'ARS'
                      ? `≈ ${formatUSD(amountInUSD)}`
                      : undefined}
                  color={typeColor}
                  hero
                  valueSx={{ fontSize: { xs: '1.6rem', sm: '2rem' } }}
                  sx={{ minHeight: 100 }}
                />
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

            <AnimatedItem>
              <ReviewSection label="DETALLE">
                <ReviewInfoList>
                  <ReviewInfoRow label="Categoría" value={category} />
                  <ReviewInfoRow label="Descripción" value={description || '—'} />
                  {type === 'expense' && <ReviewInfoRow label="Método" value={methodLabel} />}
                </ReviewInfoList>
              </ReviewSection>
            </AnimatedItem>

            {isImmediateDeduction && (
              <AnimatedItem>
                <ReviewSection label="IMPACTO">
                  <ReviewStat
                    label="Ahorros"
                    value={currency === 'ARS' ? formatAmount(savingsAfterARS) : formatAmount(savingsAfterUSD, true)}
                    sub={`antes ${currency === 'ARS' ? formatAmount(currentSavingsARS) : formatAmount(currentSavingsUSD, true)} · ${deltaText}`}
                    color={typeColor}
                  />
                </ReviewSection>
              </AnimatedItem>
            )}
          </AnimatedGroup>
        </Box>

        <Box sx={{ px: 3, pb: 3, pt: 2, flexShrink: 0 }}>
          {renderActionButton(
            type === 'expense' ? 'Confirmar gasto' : 'Confirmar ingreso',
            handleSubmit,
            false,
            submitting
          )}
        </Box>
      </Box>
    );
  };

  // ── Éxito ──────────────────────────────────────────────────────────────────
  const renderSuccess = () => {
    if (!savedSnapshot) return null;
    const snap = savedSnapshot;
    const snapColor = snap.type === 'expense' ? theme.palette.error.main : theme.palette.success.main;
    const snapColorBg = snap.type === 'expense' ? theme.palette.error.dark : theme.palette.success.dark;

    return (
      <AnimatedSuccess color={snapColor} title={snap.type === 'expense' ? '¡Gasto registrado!' : '¡Ingreso registrado!'}>
        <Typography variant="h4" sx={{ fontWeight: 700, color: snapColor, mb: 0.5 }}>{snap.amountText}</Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>{snap.category}</Typography>
        {snap.isImmediateDeduction && <Chip label={`Ahorros  ${formatARS(snap.savingsAfterARS)}`} sx={{ bgcolor: alpha(theme.palette.text.primary, 0.06), color: 'text.primary', fontWeight: 600, px: 1, mb: 4 }} />}
        <Button fullWidth variant="contained" size="large" onClick={handleLoadAnother}
          sx={{ maxWidth: 320, bgcolor: snapColor, color: 'white', borderRadius: 999, py: 1.5, fontWeight: 600, textTransform: 'none', '&:hover': { bgcolor: snapColorBg } }}>
          Cargar otro
        </Button>
        <Button onClick={() => navigate(-1)} sx={{ mt: 1, textTransform: 'none', color: 'text.secondary' }}>Volver</Button>
      </AnimatedSuccess>
    );
  };

  // En la pantalla de éxito no hay paso anterior: Esc cae en onClose y vuelve
  // a la pantalla desde la que arrancó el flujo.
  return (
    <LocalizationProvider dateAdapter={AdapterDateFns} adapterLocale={es}>
    <WizardShell busy={submitting} bare
      onBack={!savedSnapshot && step > 1 ? goBack : undefined}
      onClose={handleClose} onEnter={() => {
      // En la pantalla de éxito (check) Enter equivale a "Cargar otro". No hay
      // paso al que avanzar y evita reenviar el movimiento ya guardado.
      if (savedSnapshot) {
        handleLoadAnother();
        return;
      }
      if (step === 1 && canStep1) goNext();
      else if (step === 2 && category) goNext();
      else if (step === 3 && canStep3) goNext();
      else if (step === 4 && hasInstallmentStep) goNext();
      else if (isReviewStep) handleSubmit();
    }}>
      <AnimatedStep step={step} sx={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        {/* Los pasos ocupan el alto con flex (no height:100%): en desktop el
            sheet usa max-height y la altura porcentual no resuelve, lo que
            dejaba el contenido sin scroll y el botón fuera de vista. */}
        {step === 1 && renderStep1()}
        {step === 2 && renderStep2()}
        {step === 3 && renderStep3()}
        {step === 4 && (hasInstallmentStep ? renderInstallmentsStep() : renderStep4())}
        {step === 5 && hasInstallmentStep && renderStep4()}
        {step === totalSteps + 1 && renderSuccess()}
      </AnimatedStep>

      <Snackbar open={!!error} autoHideDuration={6000} onClose={() => setError('')} anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}>
        <Alert severity="error" variant="filled" onClose={() => setError('')} sx={{ width: '100%', borderRadius: 2 }}>{error}</Alert>
      </Snackbar>
    </WizardShell>
    </LocalizationProvider>
  );
};

export default NewTransaction;
