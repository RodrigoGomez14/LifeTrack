import React, { useEffect, useState } from 'react';
import './App.css';
import { BrowserRouter as Router, Route, Routes, Navigate } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import Login from './pages/basics/Login.jsx';
import Loading from './pages/basics/Loading.jsx';
import AppRoutes from './navigation/AppRoutes';
import ScrollToTop from './components/layout/ScrollToTop';
import PhotoUploadStatus from './components/plants/PhotoUploadStatus';
import { signOut, subscribeToAuthChanges } from './services/auth';
import { subscribeToUserPath } from './services/database';
import { normalizeHarvestedAmbientes } from './services/plants';
import { resetUserSliceSubscriptions } from './services/userDataSubscriptions';
import {
  isDateISOMigrated,
  runDateISOMigration,
} from './services/dateISOMigration';
import {
  ensureFinanceYears,
  resetFinanceYears,
  setFinanceMode,
} from './services/financeYears';
import { resetExchangeYears } from './services/exchangeYears';
import {
  buildCreditCards,
  buildFinances,
  emptyUserData,
} from './domain/userData';
import { useStore } from './store';
import { paths } from './navigation/paths';
import { preloadPath } from './navigation/preload';
import { ThemeProvider } from '@mui/material/styles';
import { Box, Button, CssBaseline, Typography } from '@mui/material';
import theme from './theme';

const DataErrorScreen = ({ onRetry }) => (
  <Box
    sx={{
      minHeight: '100vh',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 2,
      px: 3,
      textAlign: 'center',
      bgcolor: 'background.default',
    }}
  >
    <Typography variant="h5" fontWeight={800}>
      No pudimos cargar tus datos
    </Typography>
    <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 420 }}>
      Revisá tu conexión o volvé a iniciar sesión. Si el problema sigue, puede
      ser un permiso de la base de datos.
    </Typography>
    <Box sx={{ display: 'flex', gap: 1.5, mt: 1, flexWrap: 'wrap', justifyContent: 'center' }}>
      <Button variant="contained" onClick={onRetry}>
        Reintentar
      </Button>
      <Button variant="outlined" onClick={() => signOut()}>
        Cerrar sesión
      </Button>
    </Box>
  </Box>
);

function App() {
  const {
    userLoggedIn,
    userData,
    setUserLoggedIn,
    isLoading,
    setIsLoading,
    setUserData,
    updateUserData,
    setDollarRate,
  } = useStore();
  const [dataError, setDataError] = useState(null);

  useEffect(() => {
    let subscriptions = [];
    let prevUid = null;
    let disposed = false;
    let generation = 0;

    const fetchDollarRate = () => {
      fetch('https://dolarapi.com/v1/dolares/blue')
        .then((response) => response.json())
        .then((data) => {
          setDollarRate(data);
          try {
            localStorage.setItem('lifetrack:lastDollarRate', JSON.stringify(data));
          } catch {}
        })
        .catch(() => {
          // Si la API falla, reusamos la última cotización conocida en vez
          // de convertir USD a 1:1 en silencio.
          try {
            const cached = JSON.parse(localStorage.getItem('lifetrack:lastDollarRate'));
            if (cached?.venta) setDollarRate(cached);
          } catch {}
        });
    };

    const unsubscribe = subscribeToAuthChanges((user) => {
      if (user) {
        const isNewLogin = user.uid !== prevUid;
        prevUid = user.uid;
        if (!isNewLogin) return; // token refresh: el SDK mantiene las suscripciones

        // Limpiar la sesión anterior (cambio de cuenta) e invalidar callbacks
        // que pudieran estar en vuelo.
        subscriptions.forEach((off) => off());
        subscriptions = [];
        resetUserSliceSubscriptions();
        resetFinanceYears();
        resetExchangeYears();
        const currentGeneration = ++generation;

        setIsLoading(true);
        setDataError(null);
        setUserLoggedIn(false);
        setUserData(emptyUserData());
        fetchDollarRate();
        // Home es la primera ruta: pedir su chunk mientras cargan los datos.
        preloadPath(paths.home);

        // Núcleo necesario para Home/shell. Plantas, hábitos, exchanges,
        // fondos y pagos se cargan bajo demanda desde SliceGate.
        const pending = new Set([
          'creditCards',
          'savings',
          'config',
          'finance',
        ]);

        const isCurrent = () => !disposed && generation === currentGeneration;
        const markLoaded = (path) => {
          if (!isCurrent()) return;
          pending.delete(path);
          if (pending.size === 0) setIsLoading(false);
        };
        const onError = (error) => {
          if (!isCurrent()) return;
          setDataError(error || new Error('No se pudo leer la base de datos'));
          setIsLoading(false);
        };
        const add = (path, apply) => {
          subscriptions.push(subscribeToUserPath(path, (data) => {
            if (!isCurrent()) return;
            updateUserData((prev) => apply(prev || emptyUserData(), data));
            setUserLoggedIn(true);
            setDataError(null);
            markLoaded(path);
          }, onError));
        };

        add('creditCards', (prev, data) => ({ ...prev, creditCards: buildCreditCards(data) }));
        add('savings', (prev, data) => ({ ...prev, savings: data || {} }));
        add('config', (prev, data) => ({ ...prev, config: data || {} }));

        const startFullFinance = () => new Promise((resolve) => {
          let remaining = 2;
          let fullExpenses = null;
          let fullIncomes = null;

          const done = () => {
            remaining -= 1;
            if (remaining === 0) resolve();
          };

          subscriptions.push(subscribeToUserPath('expenses', (data) => {
            if (!isCurrent()) return;
            fullExpenses = data;
            updateUserData((prev) => ({
              ...prev,
              finances: buildFinances(fullExpenses, fullIncomes),
            }));
            setUserLoggedIn(true);
            setDataError(null);
            done();
          }, onError));

          subscriptions.push(subscribeToUserPath('incomes', (data) => {
            if (!isCurrent()) return;
            fullIncomes = data;
            updateUserData((prev) => ({
              ...prev,
              finances: buildFinances(fullExpenses, fullIncomes),
            }));
            setUserLoggedIn(true);
            setDataError(null);
            done();
          }, onError));
        });

        const setupFinance = async () => {
          let migrated = false;
          try {
            migrated = await isDateISOMigrated();
          } catch {
            migrated = false;
          }
          if (!isCurrent()) return;

          if (migrated) {
            setFinanceMode('query');
            try {
              const year = new Date().getFullYear();
              await ensureFinanceYears([year, year - 1, year + 1]);
              if (!isCurrent()) return;
              markLoaded('finance');
              return;
            } catch {
              // Si la query falla (por ejemplo, falta el índice), volvemos al
              // modo full para no dejar la app sin datos.
              resetFinanceYears();
            }
          }

          setFinanceMode('full');
          await startFullFinance();
          if (!isCurrent()) return;
          markLoaded('finance');

          // Migración para que el próximo login ya pueda usar queries por año.
          runDateISOMigration().catch((error) => {
            // eslint-disable-next-line no-console
            console.warn('[LifeTrack] Migración dateISO pendiente:', error?.message || error);
          });
        };

        setupFinance().catch((error) => {
          if (!isCurrent()) return;
          setDataError(error || new Error('No se pudieron cargar las finanzas'));
          setIsLoading(false);
        });
      } else {
        // Logout o estado inicial sin sesión.
        prevUid = null;
        generation += 1;
        subscriptions.forEach((off) => off());
        subscriptions = [];
        resetUserSliceSubscriptions();
        resetFinanceYears();
        resetExchangeYears();
        setUserData(null);
        setUserLoggedIn(false);
        setDataError(null);
        setIsLoading(false);
      }
    });

    return () => {
      disposed = true;
      generation += 1;
      subscriptions.forEach((off) => off());
      subscriptions = [];
      resetUserSliceSubscriptions();
      resetFinanceYears();
      resetExchangeYears();
      unsubscribe();
    };
  }, [setUserData, setUserLoggedIn, setIsLoading, setDollarRate, updateUserData]);

  // Normalización de datos viejos: las plantas que ya están en cosecha pero
  // quedaron asociadas a un ambiente se sacan solas (ambienteId = null).
  // Es idempotente: si ya está todo limpio, no escribe nada.
  useEffect(() => {
    if (!userData?.plants?.active) return;
    normalizeHarvestedAmbientes(userData.plants.active).catch(() => {});
  }, [userData?.plants?.active]);

  // Gate principal: mientras isLoading sea true no montamos la app. El splash
  // se mantiene montado durante su fade-out para entregar la app sin corte.
  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <AnimatePresence>
        {isLoading && <Loading key="app-loader" />}
      </AnimatePresence>
      {!isLoading && (
        dataError ? (
          <DataErrorScreen onRetry={() => window.location.reload()} />
        ) : userLoggedIn ? (
          <Router future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
            <ScrollToTop />
            <AppRoutes />
            <PhotoUploadStatus />
          </Router>
        ) : (
          <Router future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
            <Routes>
              <Route path="/" element={<Login />} />
              <Route path="*" element={<Navigate to="/" />} />
            </Routes>
          </Router>
        )
      )}
    </ThemeProvider>
  );
}

export default App;
