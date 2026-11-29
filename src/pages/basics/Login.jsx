import React, { useState, useMemo, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box,
  Typography,
  TextField,
  Button,
  IconButton,
  InputAdornment,
  Avatar,
  Stack,
  Divider,
  Chip,
  CircularProgress,
  Fade,
  Alert,
  Paper,
  alpha,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import VisibilityIcon from '@mui/icons-material/Visibility';
import VisibilityOffIcon from '@mui/icons-material/VisibilityOff';
import GoogleIcon from '@mui/icons-material/Google';
import AppleIcon from '@mui/icons-material/Apple';
import PhotoCameraIcon from '@mui/icons-material/PhotoCamera';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import RadioButtonUncheckedIcon from '@mui/icons-material/RadioButtonUnchecked';
import AttachMoneyIcon from '@mui/icons-material/AttachMoney';
import SavingsIcon from '@mui/icons-material/Savings';
import WaterDropIcon from '@mui/icons-material/WaterDrop';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import { useAuth } from '../../hooks/useAuth';
import { paths } from '../../navigation/paths';
import { uploadProfilePhoto } from '../../services/storage';
import { compressProfilePhoto } from '../../utils';
import { AnimatedSuccess } from '../../design-system';
import WizardProgressDots from '../../components/plants/WizardProgressDots';

// ── Helpers a nivel módulo ──────────────────────────────────────────────────

const validateEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

const calculatePasswordStrength = (password) => {
  if (!password) return { score: 0, label: '', requirements: { length: false, upper: false, number: false, symbol: false } };
  const requirements = {
    length: password.length >= 8,
    upper: /[A-Z]/.test(password),
    number: /[0-9]/.test(password),
    symbol: /[^A-Za-z0-9]/.test(password),
  };
  const score = Object.values(requirements).filter(Boolean).length;
  const label = score <= 1 ? 'Débil' : score === 2 ? 'Media' : score === 3 ? 'Fuerte' : 'Muy fuerte';
  return { score, label, requirements };
};

// Mapeo de códigos de error de Firebase a mensajes en español
const mapFirebaseError = (code) => {
  switch (code) {
    case 'auth/user-not-found':
      return 'No existe una cuenta con este email';
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'Email o contraseña incorrectos';
    case 'auth/email-already-in-use':
      return 'Ya existe una cuenta con este email';
    case 'auth/invalid-email':
      return 'Email no válido';
    case 'auth/weak-password':
      return 'La contraseña es demasiado débil';
    case 'auth/too-many-requests':
      return 'Demasiados intentos fallidos. Inténtalo más tarde';
    case 'auth/network-request-failed':
      return 'Error de conexión. Verificá tu internet';
    case 'auth/popup-closed-by-user':
      return 'Ventana cerrada antes de completar el inicio de sesión';
    case 'auth/popup-blocked':
      return 'El navegador bloqueó la ventana de Google. Habilitá las ventanas emergentes e intentá de nuevo';
    case 'auth/web-storage-unsupported':
      return 'Tu navegador está bloqueando las cookies necesarias. Habilitá las cookies o probá desde otro navegador';
    case 'auth/operation-not-supported-in-this-environment':
      return 'Este entorno no permite iniciar sesión con Google. Abrí la app en un navegador actualizado';
    case 'auth/cancelled-popup-request':
      return 'Se interrumpió el inicio de sesión con Google. Intentá de nuevo';
    case 'auth/redirect-cancelled-by-user':
      return 'Se canceló el inicio de sesión con Google. Intentá de nuevo';
    case 'auth/unauthorized-domain':
      return 'Este dominio no está autorizado para iniciar sesión con Google';
    case 'auth/operation-not-allowed':
      return 'El inicio de sesión con Google no está habilitado en Firebase';
    case 'auth/account-exists-with-different-credential':
      return 'Ya existe una cuenta con este email. Iniciá sesión con tu contraseña y luego vinculá Google desde tu perfil';
    case 'auth/credential-already-in-use':
      return 'Esta cuenta de Google ya está vinculada a otro usuario';
    case 'auth/internal-error':
      return 'No pudimos completar el inicio de sesión con Google. Intentá de nuevo';
    default:
      return 'Algo salió mal. Inténtalo de nuevo';
  }
};

// ── Piezas compartidas del auth (mismo lenguaje que wizards/páginas) ────────

const AUTH_CARD_SX = {
  bgcolor: 'background.paper',
  borderRadius: 3,
  overflow: 'hidden',
};

const PRIMARY_BUTTON_SX = {
  borderRadius: 999,
  py: 1.5,
  fontWeight: 600,
  fontSize: '1rem',
  textTransform: 'none',
};

const SOCIAL_BUTTON_SX = {
  borderRadius: 999,
  py: 1.3,
  fontWeight: 600,
  textTransform: 'none',
  borderColor: 'divider',
  color: 'text.primary',
  justifyContent: 'center',
};

const AuthScreen = ({ children }) => (
  <Box sx={{ width: '100%', margin: 'auto', px: 2, py: 4, display: 'flex', justifyContent: 'center' }}>
    <Box sx={{ width: '100%', maxWidth: 460 }}>{children}</Box>
  </Box>
);

const AuthHeader = ({ title, onBack }) => (
  <Box
    sx={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      px: 2,
      py: 1.5,
      borderBottom: '1px solid',
      borderColor: 'divider',
    }}
  >
    <IconButton onClick={onBack} size="small" aria-label="Volver">
      <ArrowBackIcon fontSize="small" />
    </IconButton>
    <Typography variant="body2" sx={{ fontWeight: 600, letterSpacing: 0.3 }}>
      {title}
    </Typography>
    <Box sx={{ width: 36 }} />
  </Box>
);

const AuthFooter = ({ children }) => (
  <Box sx={{ px: 3, pb: 3, pt: 2.5, mt: 1, borderTop: '1px solid', borderColor: 'divider' }}>
    {children}
  </Box>
);

// ── Componente ──────────────────────────────────────────────────────────────

const Login = () => {
  const theme = useTheme();
  const logoSrc = `${process.env.PUBLIC_URL}${theme.palette.mode === 'light' ? '/lifetrack_logo.svg' : '/lifetrack_logo_dark.svg'}`;
  const navigate = useNavigate();
  const {
    signIn,
    signUp,
    signInWithGoogle,
    getGoogleRedirectResult,
    sendPasswordReset,
    updatePhotoURL,
  } = useAuth();

  // Pantalla activa: welcome | register | login
  const [currentScreen, setCurrentScreen] = useState('welcome');
  const [step, setStep] = useState(1); // 1-4 — solo para 'register'

  // Datos del wizard
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [name, setName] = useState('');
  const [lastName, setLastName] = useState('');
  const [photoFile, setPhotoFile] = useState(null);
  const [photoPreview, setPhotoPreview] = useState('');

  // Login (separados para no perder estado entre pantallas)
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);

  // UI state
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  const passwordCheck = useMemo(() => calculatePasswordStrength(password), [password]);

  // Completar el flujo de redirect (mobile / popup bloqueado). Si volvió con
  // error, lo mostramos; si volvió con sesión, App redirige solo a Home.
  useEffect(() => {
    let active = true;
    getGoogleRedirectResult()
      .then((result) => {
        if (active && result?.user) navigate(paths.home);
      })
      .catch((e) => {
        // eslint-disable-next-line no-console
        console.error('[LifeTrack] Google redirect error:', e);
        if (active) {
          // El redirect vuelve a la pantalla inicial; mostramos el error en
          // Login, que es donde están los botones de Google.
          setCurrentScreen('login');
          setError(mapFirebaseError(e?.code));
        }
      });
    return () => { active = false; };
  }, [getGoogleRedirectResult, navigate]);

  // Reset error/info al cambiar de paso o pantalla
  const goToStep = (n) => {
    setError('');
    setInfo('');
    setStep(n);
  };
  const goToScreen = (s) => {
    setError('');
    setInfo('');
    setCurrentScreen(s);
    if (s === 'register') setStep(1);
  };

  // ── Handlers de Firebase ──────────────────────────────────────────────────

  const handleGoogle = async () => {
    if (loading) return;
    setError('');
    setLoading(true);
    try {
      await signInWithGoogle();
      navigate(paths.home);
    } catch (e) {
      // eslint-disable-next-line no-console
      console.error('[LifeTrack] Google sign-in error:', e);
      setError(mapFirebaseError(e?.code));
    } finally {
      setLoading(false);
    }
  };

  const handleLoginSubmit = async () => {
    if (loading) return;
    setError('');

    if (!loginEmail || !validateEmail(loginEmail)) {
      setError('Email no válido');
      return;
    }
    if (!loginPassword) {
      setError('Ingresá tu contraseña');
      return;
    }

    setLoading(true);
    try {
      await signIn(loginEmail, loginPassword);
      navigate(paths.home);
    } catch (e) {
      setError(mapFirebaseError(e.code));
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    if (loading) return;
    setError('');
    setInfo('');

    if (!loginEmail || !validateEmail(loginEmail)) {
      setError('Ingresá tu email para recuperar la contraseña');
      return;
    }

    setLoading(true);
    try {
      await sendPasswordReset(loginEmail);
      setInfo('Te enviamos un correo para restablecer la contraseña');
    } catch (e) {
      setError(mapFirebaseError(e.code));
    } finally {
      setLoading(false);
    }
  };

  const handleStep3Submit = async () => {
    if (loading) return;
    setError('');

    if (!name.trim()) {
      setError('Ingresá tu nombre');
      return;
    }

    const displayName = lastName.trim() ? `${name.trim()} ${lastName.trim()}` : name.trim();

    setLoading(true);
    try {
      await signUp({ email, password, displayName });

      if (photoFile) {
        try {
          const url = await uploadProfilePhoto(await compressProfilePhoto(photoFile));
          await updatePhotoURL(url);
        } catch {}
      }

      goToStep(4);
    } catch (e) {
      setError(mapFirebaseError(e.code));
    } finally {
      setLoading(false);
    }
  };

  const handlePhotoSelect = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setPhotoFile(file);
    setPhotoPreview(URL.createObjectURL(file));
  };

  // ── Validaciones por paso ─────────────────────────────────────────────────

  const canAdvanceStep1 = email.trim() && validateEmail(email);
  const canAdvanceStep2 =
    passwordCheck.requirements.length &&
    passwordCheck.requirements.upper &&
    passwordCheck.requirements.number;
  const canAdvanceStep3 = name.trim().length > 0;

  // ── Estilos locales ───────────────────────────────────────────────────────

  const inputSx = {
    '& .MuiOutlinedInput-root': {
      borderRadius: 2,
      '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
        borderColor: theme.palette.primary.main,
        borderWidth: 2,
      },
    },
    '& .MuiInputLabel-root.Mui-focused': {
      color: theme.palette.primary.main,
    },
  };

  const renderCard = ({ title, onBack, currentStep, children, footer }) => (
    <AuthScreen>
      <Paper sx={AUTH_CARD_SX}>
        <AuthHeader title={title} onBack={onBack} />
        {currentStep != null && <WizardProgressDots total={4} current={currentStep} />}
        <Box sx={{ px: 3, pt: currentStep != null ? 1 : 2, pb: 2.5 }}>{children}</Box>
        {footer && <AuthFooter>{footer}</AuthFooter>}
      </Paper>
    </AuthScreen>
  );

  // ── PANTALLA 0 — Welcome ─────────────────────────────────────────────────

  const renderWelcome = () => (
    <AuthScreen>
      <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', mb: 3 }}>
        <Box component="img" src={logoSrc} alt="" sx={{ width: 80, height: 'auto', mb: 2, display: 'block' }} />
        <Typography variant="h4" sx={{ fontWeight: 800, letterSpacing: -0.5 }}>
          LifeTrack
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
          Tu vida, en un solo lugar.
        </Typography>
      </Box>

      <Box
        sx={{
          width: '100%',
          maxWidth: 400,
          mx: 'auto',
          mb: 3,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'stretch',
        }}
      >
        {[
          {
            key: 'ing',
            icon: AttachMoneyIcon,
            color: theme.palette.success.main,
            label: 'Ingresos',
            value: '$550k',
            chip: '+12%',
            rotate: -1.4,
          },
          {
            key: 'med',
            icon: WaterDropIcon,
            color: theme.palette.info.main,
            label: 'Mediciones',
            pills: [
              { label: 'pH', color: '#4CAF50' },
              { label: 'EC', color: '#2196F3' },
              { label: 'PPM', color: '#FF9800' },
              { label: 'Temp', color: '#E91E63' },
            ],
            rotate: 1.6,
          },
          {
            key: 'aho',
            icon: SavingsIcon,
            color: theme.palette.secondary.main,
            label: 'Ahorros',
            value: '3 fondos · $450k',
            rotate: -3,
          },
        ].map((item, index) => (
          <Paper
            key={item.key}
            variant="outlined"
            sx={{
              position: 'relative',
              zIndex: 3 - index,
              mt: index === 0 ? 0 : '-20px',
              p: 2,
              minHeight: 90,
              display: 'flex',
              alignItems: 'center',
              gap: 1.5,
              borderRadius: 4,
              bgcolor: 'background.paper',
              backgroundImage: `linear-gradient(0deg, ${alpha(item.color, 0.1)}, ${alpha(item.color, 0.1)})`,
              borderColor: alpha(item.color, 0.28),
              boxShadow: '0 12px 28px rgba(0, 0, 0, 0.38)',
              transform: `rotate(${item.rotate}deg)`,
              transition: 'transform 0.2s ease, box-shadow 0.2s ease, border-color 0.2s ease',
              '&:hover': {
                transform: 'rotate(0deg) translateY(-2px)',
                zIndex: 10,
                boxShadow: '0 18px 40px rgba(0, 0, 0, 0.5)',
              },
            }}
          >
            <Avatar sx={{ width: 44, height: 44, bgcolor: alpha(item.color, 0.16), color: item.color, flexShrink: 0 }}>
              <item.icon sx={{ fontSize: 22 }} />
            </Avatar>
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography variant="caption" sx={{ display: 'block', fontWeight: 600, color: 'text.secondary' }}>
                {item.label}
              </Typography>
              {item.pills ? (
                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5, mt: 0.5 }}>
                  {item.pills.map((pill) => (
                    <Box
                      key={pill.label}
                      component="span"
                      sx={{
                        px: 0.75,
                        py: 0.1,
                        borderRadius: 999,
                        fontSize: '0.66rem',
                        fontWeight: 700,
                        lineHeight: 1.5,
                        bgcolor: alpha(pill.color, 0.14),
                        color: pill.color,
                      }}
                    >
                      {pill.label}
                    </Box>
                  ))}
                </Box>
              ) : (
                <Typography variant="body2" sx={{ fontWeight: 700 }}>
                  {item.value}
                </Typography>
              )}
            </Box>
            {item.chip && (
              <Chip
                size="small"
                icon={<TrendingUpIcon sx={{ fontSize: 13 }} />}
                label={item.chip}
                sx={{
                  height: 24,
                  fontSize: '0.72rem',
                  fontWeight: 700,
                  bgcolor: alpha(theme.palette.success.main, 0.14),
                  color: theme.palette.success.main,
                  '& .MuiChip-icon': { color: theme.palette.success.main },
                }}
              />
            )}
          </Paper>
        ))}
      </Box>

      <Button fullWidth variant="contained" onClick={() => goToScreen('register')} sx={PRIMARY_BUTTON_SX}>
        Crear cuenta
      </Button>
      <Button
        fullWidth
        variant="outlined"
        onClick={() => goToScreen('login')}
        sx={{ ...PRIMARY_BUTTON_SX, mt: 1.5 }}
      >
        Ya tengo cuenta
      </Button>
    </AuthScreen>
  );

  // ── PASO 1 — Email ───────────────────────────────────────────────────────

  const renderStep1 = () => renderCard({
    title: 'Crear cuenta',
    onBack: () => goToScreen('welcome'),
    currentStep: 0,
    children: (
      <>
        <Typography variant="h4" sx={{ fontWeight: 700, mt: 1, mb: 0.5 }}>
          Creá tu cuenta
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
          Te lleva menos de un minuto.
        </Typography>

        <Stack spacing={1.25}>
          <Button fullWidth variant="outlined" startIcon={<AppleIcon />} sx={SOCIAL_BUTTON_SX}>
            Continuar con Apple
          </Button>
          <Button
            fullWidth
            variant="outlined"
            startIcon={<GoogleIcon />}
            onClick={handleGoogle}
            disabled={loading}
            sx={SOCIAL_BUTTON_SX}
          >
            {loading ? <CircularProgress size={20} /> : 'Continuar con Google'}
          </Button>
        </Stack>

        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, my: 2.5 }}>
          <Divider sx={{ flex: 1 }} />
          <Typography variant="caption" color="text.secondary">
            o continúa con email
          </Typography>
          <Divider sx={{ flex: 1 }} />
        </Box>

        <TextField
          fullWidth
          label="Email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          sx={inputSx}
        />

        {error && (
          <Alert severity="error" sx={{ mt: 2, borderRadius: 2 }}>
            {error}
          </Alert>
        )}
      </>
    ),
    footer: (
      <>
        <Button
          fullWidth
          variant="contained"
          disabled={!canAdvanceStep1 || loading}
          onClick={() => goToStep(2)}
          sx={PRIMARY_BUTTON_SX}
        >
          Continuar
        </Button>
        <Typography
          variant="caption"
          color="text.secondary"
          sx={{ display: 'block', textAlign: 'center', mt: 2, lineHeight: 1.4 }}
        >
          Al continuar aceptás los Términos y la Política de Privacidad.
        </Typography>
      </>
    ),
  });

  // ── PASO 2 — Contraseña ──────────────────────────────────────────────────

  const renderStep2 = () => {
    const req = passwordCheck.requirements;
    const strengthColor =
      passwordCheck.score <= 1
        ? theme.palette.error.main
        : passwordCheck.score === 2
          ? theme.palette.warning.main
          : theme.palette.success.main;

    const renderRequirement = (met, label, optional = false) => (
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, py: 0.5 }}>
        {met ? (
          <CheckCircleIcon sx={{ fontSize: 18, color: theme.palette.success.main }} />
        ) : (
          <RadioButtonUncheckedIcon
            sx={{
              fontSize: 18,
              color: optional ? theme.palette.text.disabled : alpha(theme.palette.text.disabled, 0.6),
            }}
          />
        )}
        <Typography
          variant="body2"
          sx={{ color: met ? 'text.primary' : 'text.secondary', fontWeight: met ? 500 : 400 }}
        >
          {label}
        </Typography>
      </Box>
    );

    return renderCard({
      title: 'Crear cuenta',
      onBack: () => goToStep(1),
      currentStep: 1,
      children: (
        <>
          <Typography variant="h4" sx={{ fontWeight: 700, mt: 1, mb: 0.5 }}>
            Creá una contraseña
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
            Será tu llave para entrar a LifeTrack.
          </Typography>

          <TextField
            fullWidth
            label="Contraseña"
            type={showPassword ? 'text' : 'password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            sx={inputSx}
            InputProps={{
              endAdornment: (
                <InputAdornment position="end">
                  <IconButton onClick={() => setShowPassword(!showPassword)} edge="end" size="small">
                    {showPassword ? <VisibilityOffIcon /> : <VisibilityIcon />}
                  </IconButton>
                </InputAdornment>
              ),
            }}
          />

          {/* Barra de fuerza */}
          <Box sx={{ mt: 2, mb: 1 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
              <Typography variant="caption" sx={{ fontWeight: 600, color: 'text.secondary' }}>
                Fuerza
              </Typography>
              <Typography variant="caption" sx={{ fontWeight: 600, color: strengthColor }}>
                {passwordCheck.label || '—'}
              </Typography>
            </Box>
            <Box sx={{ display: 'flex', gap: 0.5 }}>
              {[0, 1, 2, 3].map((i) => (
                <Box
                  key={i}
                  sx={{
                    flex: 1,
                    height: 6,
                    borderRadius: 999,
                    bgcolor: i < passwordCheck.score
                      ? strengthColor
                      : alpha(theme.palette.text.disabled, 0.2),
                    transition: 'background-color 0.2s ease',
                  }}
                />
              ))}
            </Box>
          </Box>

          {/* Checklist */}
          <Box sx={{ mt: 2 }}>
            {renderRequirement(req.length, 'Mínimo 8 caracteres')}
            {renderRequirement(req.upper, 'Una letra mayúscula')}
            {renderRequirement(req.number, 'Un número')}
            {renderRequirement(req.symbol, 'Un símbolo (opcional)', true)}
          </Box>

          {error && (
            <Alert severity="error" sx={{ mt: 2, borderRadius: 2 }}>
              {error}
            </Alert>
          )}
        </>
      ),
      footer: (
        <Button
          fullWidth
          variant="contained"
          disabled={!canAdvanceStep2 || loading}
          onClick={() => goToStep(3)}
          sx={PRIMARY_BUTTON_SX}
        >
          Continuar
        </Button>
      ),
    });
  };

  // ── PASO 3 — Nombre y foto ───────────────────────────────────────────────

  const renderStep3 = () => renderCard({
    title: 'Crear cuenta',
    onBack: () => goToStep(2),
    currentStep: 2,
    children: (
      <>
        <Typography variant="h4" sx={{ fontWeight: 700, mt: 1, mb: 0.5 }}>
          ¿Cómo te llamás?
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
          Así te llamaremos en la app.
        </Typography>

        {/* Avatar */}
        <Box sx={{ display: 'flex', justifyContent: 'center', mb: 3 }}>
          <Box sx={{ position: 'relative' }}>
            <Avatar
              src={photoPreview}
              sx={{
                width: 112,
                height: 112,
                bgcolor: alpha(theme.palette.secondary.main, 0.18),
                color: theme.palette.secondary.dark,
                fontSize: 44,
                fontWeight: 700,
              }}
            >
              {!photoPreview && (name ? name.charAt(0).toUpperCase() : '?')}
            </Avatar>
            <input
              accept="image/*"
              id="photo-input"
              type="file"
              hidden
              onChange={handlePhotoSelect}
            />
            <label htmlFor="photo-input">
              <IconButton
                component="span"
                sx={{
                  position: 'absolute',
                  bottom: 0,
                  right: 0,
                  bgcolor: theme.palette.success.main,
                  color: 'white',
                  width: 36,
                  height: 36,
                  '&:hover': { bgcolor: theme.palette.success.dark },
                }}
              >
                <PhotoCameraIcon fontSize="small" />
              </IconButton>
            </label>
          </Box>
        </Box>

        <Stack spacing={2}>
          <TextField
            fullWidth
            label="Nombre"
            value={name}
            onChange={(e) => setName(e.target.value)}
            sx={inputSx}
          />
          <TextField
            fullWidth
            label="Apellido (opcional)"
            value={lastName}
            onChange={(e) => setLastName(e.target.value)}
            sx={inputSx}
          />
        </Stack>

        {error && (
          <Alert severity="error" sx={{ mt: 2, borderRadius: 2 }}>
            {error}
          </Alert>
        )}
      </>
    ),
    footer: (
      <Button
        fullWidth
        variant="contained"
        disabled={!canAdvanceStep3 || loading}
        onClick={handleStep3Submit}
        sx={PRIMARY_BUTTON_SX}
      >
        {loading ? <CircularProgress size={22} sx={{ color: 'white' }} /> : 'Continuar'}
      </Button>
    ),
  });

  // ── PASO 4 — Done (mismo patrón de éxito que los wizards) ────────────────

  const renderStep4 = () => (
    <AnimatedSuccess color={theme.palette.primary.main} title={`¡Todo listo, ${name}!`}>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        Tu cuenta está creada. Vamos a configurar tu primer registro.
      </Typography>

      <Stack direction="row" spacing={1} sx={{ mb: 4, justifyContent: 'center', flexWrap: 'wrap' }}>
        <Chip
          label="Finanzas"
          sx={{ bgcolor: alpha(theme.palette.primary.main, 0.12), color: theme.palette.primary.light, fontWeight: 600 }}
        />
        <Chip
          label="Hábitos"
          sx={{ bgcolor: alpha(theme.palette.secondary.main, 0.15), color: theme.palette.secondary.light, fontWeight: 600 }}
        />
      </Stack>

      <Box sx={{ width: '100%', maxWidth: 360, mx: 'auto' }}>
        <Button
          fullWidth
          variant="contained"
          onClick={() => navigate(paths.home)}
          sx={{ ...PRIMARY_BUTTON_SX, maxWidth: 320, mx: 'auto' }}
        >
          Empezar a usar LifeTrack
        </Button>
      </Box>
    </AnimatedSuccess>
  );

  // ── PANTALLA LOGIN ───────────────────────────────────────────────────────

  const renderLogin = () => renderCard({
    title: 'Iniciar sesión',
    onBack: () => goToScreen('welcome'),
    children: (
      <Box
        component="form"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          handleLoginSubmit();
        }}
      >
        <Typography variant="h4" sx={{ fontWeight: 700, mt: 1, mb: 0.5 }}>
          Bienvenido de vuelta
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
          Ingresá a tu cuenta.
        </Typography>

        <Stack spacing={2}>
          <TextField
            fullWidth
            label="Email"
            type="email"
            autoComplete="email"
            value={loginEmail}
            onChange={(e) => setLoginEmail(e.target.value)}
            sx={inputSx}
          />
          <TextField
            fullWidth
            label="Contraseña"
            type={showLoginPassword ? 'text' : 'password'}
            autoComplete="current-password"
            value={loginPassword}
            onChange={(e) => setLoginPassword(e.target.value)}
            sx={inputSx}
            InputProps={{
              endAdornment: (
                <InputAdornment position="end">
                  <IconButton onClick={() => setShowLoginPassword(!showLoginPassword)} edge="end" size="small">
                    {showLoginPassword ? <VisibilityOffIcon /> : <VisibilityIcon />}
                  </IconButton>
                </InputAdornment>
              ),
            }}
          />
        </Stack>

        <Box sx={{ display: 'flex', justifyContent: 'flex-end', mt: 1 }}>
          <Button
            onClick={handleForgotPassword}
            disabled={loading}
            sx={{ textTransform: 'none', fontWeight: 500 }}
            size="small"
          >
            ¿Olvidaste tu contraseña?
          </Button>
        </Box>

        {error && (
          <Alert severity="error" sx={{ mt: 1.5, borderRadius: 2 }}>
            {error}
          </Alert>
        )}
        {info && (
          <Alert severity="success" sx={{ mt: 1.5, borderRadius: 2 }}>
            {info}
          </Alert>
        )}

        <Button
          fullWidth
          variant="contained"
          type="submit"
          disabled={loading}
          sx={{ ...PRIMARY_BUTTON_SX, mt: 2 }}
        >
          {loading ? <CircularProgress size={22} sx={{ color: 'white' }} /> : 'Iniciar sesión'}
        </Button>

        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, my: 3 }}>
          <Divider sx={{ flex: 1 }} />
          <Typography variant="caption" color="text.secondary">
            o
          </Typography>
          <Divider sx={{ flex: 1 }} />
        </Box>

        <Button
          fullWidth
          variant="outlined"
          startIcon={<GoogleIcon />}
          onClick={handleGoogle}
          disabled={loading}
          sx={SOCIAL_BUTTON_SX}
        >
          Continuar con Google
        </Button>
      </Box>
    ),
    footer: (
      <Typography variant="body2" color="text.secondary" sx={{ textAlign: 'center' }}>
        ¿No tenés cuenta?{' '}
        <Box
          component="span"
          onClick={() => goToScreen('welcome')}
          sx={{
            color: 'primary.light',
            fontWeight: 600,
            cursor: 'pointer',
            '&:hover': { textDecoration: 'underline' },
          }}
        >
          Crear una
        </Box>
      </Typography>
    ),
  });

  // ── Render principal ─────────────────────────────────────────────────────

  const renderActive = () => {
    if (currentScreen === 'welcome') return renderWelcome();
    if (currentScreen === 'login') return renderLogin();
    // register
    if (step === 1) return renderStep1();
    if (step === 2) return renderStep2();
    if (step === 3) return renderStep3();
    if (step === 4) return renderStep4();
    return null;
  };

  return (
    <Fade in key={`${currentScreen}-${step}`} timeout={250}>
      <Box
        sx={{
          position: 'fixed',
          inset: 0,
          bgcolor: 'background.default',
          overflowY: 'auto',
          display: 'flex',
          flexDirection: 'column',
          pt: 'env(safe-area-inset-top)',
          pb: 'env(safe-area-inset-bottom)',
        }}
      >
        {renderActive()}
      </Box>
    </Fade>
  );
};

export default Login;
