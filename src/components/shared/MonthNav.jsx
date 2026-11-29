import React, { useEffect, useState } from 'react';
import {
  Box,
  Typography,
  IconButton,
  Button,
  ButtonBase,
  Menu,
  Tooltip,
  alpha,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { motion, AnimatePresence } from 'framer-motion';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import { getMonthName } from '../../utils';
import { APPBAR_SPACE, PAGE_MAX_WIDTH_WIDE } from '../../design-system/layoutTokens';
import { useIsDesktop } from '../../hooks/useIsDesktop';

const MONTHS = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
];

const MonthNav = ({
  year,
  month,
  onYearChange,
  onMonthChange,
  onJump,
  disabledNext = false,
  animateLabel = false,
}) => {
  const theme = useTheme();
  const isDesktop = useIsDesktop();

  const periodLabel = `${getMonthName(month)} ${year}`;

  const today = new Date();
  const isCurrentMonth = year === today.getFullYear() && month === today.getMonth() + 1;

  const [pickerAnchor, setPickerAnchor] = useState(null);
  const [pickerYear, setPickerYear] = useState(year);

  // Al cruzar el año, mes y año tienen que cambiar en una sola operación.
  // `onMonthChange` + `onYearChange` por separado se pisan: cada setter parte
  // del mes/año del render anterior (ej. enero → quedaba enero del año -1).
  const goPrev = () => {
    if (month === 1) {
      if (onJump) {
        onJump(12, year - 1);
        return;
      }
      onMonthChange(12);
      onYearChange(year - 1);
    } else {
      onMonthChange(month - 1);
    }
  };

  const goNext = () => {
    if (disabledNext) return;
    if (month === 12) {
      if (onJump) {
        onJump(1, year + 1);
        return;
      }
      onMonthChange(1);
      onYearChange(year + 1);
    } else {
      onMonthChange(month + 1);
    }
  };

  const goCurrent = () => {
    if (isCurrentMonth) return;
    if (onJump) {
      onJump(today.getMonth() + 1, today.getFullYear());
      return;
    }
    onMonthChange(today.getMonth() + 1);
    onYearChange(today.getFullYear());
  };

  const openPicker = (e) => {
    setPickerYear(year);
    setPickerAnchor(e.currentTarget);
  };

  const closePicker = () => setPickerAnchor(null);

  // La tira mobile muestra mes anterior / actual / siguiente. Al tocar un
  // vecino se navega directo; si cruza el año, se resuelve en una sola
  // operación con `onJump` (mismo criterio que las flechas).
  const goToMonth = (targetMonth, targetYear) => {
    if (targetYear !== year) {
      if (onJump) {
        onJump(targetMonth, targetYear);
        return;
      }
      onMonthChange(targetMonth);
      onYearChange(targetYear);
      return;
    }
    onMonthChange(targetMonth);
  };

  const prevCell = month === 1
    ? { month: 12, year: year - 1 }
    : { month: month - 1, year };
  const nextCell = month === 12
    ? { month: 1, year: year + 1 }
    : { month: month + 1, year };

  const mobileCells = [
    {
      ...prevCell,
      label: MONTHS[prevCell.month - 1].slice(0, 3).toUpperCase(),
      selected: false,
      isCurrent: prevCell.month === today.getMonth() + 1 && prevCell.year === today.getFullYear(),
      disabled: false,
      onClick: () => goToMonth(prevCell.month, prevCell.year),
    },
    {
      month,
      year,
      label: MONTHS[month - 1].slice(0, 3).toUpperCase(),
      selected: true,
      isCurrent: isCurrentMonth,
      disabled: false,
      onClick: openPicker,
    },
    {
      ...nextCell,
      label: MONTHS[nextCell.month - 1].slice(0, 3).toUpperCase(),
      selected: false,
      isCurrent: nextCell.month === today.getMonth() + 1 && nextCell.year === today.getFullYear(),
      disabled: disabledNext,
      onClick: () => goToMonth(nextCell.month, nextCell.year),
    },
  ];

  // Si el período ya está en el límite (flecha siguiente deshabilitada),
  // el selector tampoco deja avanzar más allá del mes actual.
  const isBeyondCap = (m, y) => disabledNext && (y > year || (y === year && m > month));

  const selectMonth = (m) => {
    closePicker();
    if (m === month && pickerYear === year) return;
    // onJump permite saltar varios meses de una sola vez sin disparar
    // las animaciones intermedias del carrusel mobile.
    if (onJump) {
      onJump(m, pickerYear);
      return;
    }
    onMonthChange(m);
    onYearChange(pickerYear);
  };

  // Navegación con teclado: ← / → para moverse, T para volver al mes actual.
  useEffect(() => {
    const onKeyDown = (e) => {
      if (pickerAnchor) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const el = document.activeElement;
      const tag = el?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el?.isContentEditable) return;
      // No secuestrar flechas dentro de diálogos, menús o tabs.
      if (el?.closest?.('[role="dialog"], [role="menu"], [role="tablist"], [role="slider"]')) return;

      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goPrev();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        goNext();
      } else if (e.key.toLowerCase() === 't') {
        e.preventDefault();
        goCurrent();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const arrowSx = {
    borderRadius: 0,
    width: { xs: 40, sm: 38 },
    height: { xs: 40, sm: 36 },
    color: 'text.secondary',
    transition: 'transform 120ms ease, color 150ms ease, background-color 150ms ease',
    '&:active': { transform: 'scale(0.86)' },
    '&:hover': {
      color: 'primary.light',
      bgcolor: alpha(theme.palette.primary.main, 0.16),
    },
  };

  return (
    <Box
      component="nav"
      aria-label="Navegación por período"
      sx={{
        position: 'sticky',
        top: APPBAR_SPACE,
        zIndex: theme.zIndex.appBar - 1,
        bgcolor: 'background.default',
        borderBottom: '1px solid',
        borderColor: alpha(theme.palette.divider, 0.6),
      }}
    >
      {isDesktop ? (
        <Box
          sx={{
            maxWidth: PAGE_MAX_WIDTH_WIDE,
            mx: 'auto',
            px: { xs: 1.5, sm: 2 },
            py: 0.5,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: { xs: 1, sm: 1.5 },
          }}
        >
        {/* Período (click = selector de mes) */}
        <Typography
          component="button"
          type="button"
          onClick={openPicker}
          aria-haspopup="menu"
          aria-expanded={Boolean(pickerAnchor)}
          aria-label={`Período ${getMonthName(month)} ${year}. Cambiar período`}
          sx={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 0.25,
            p: 0,
            border: 0,
            background: 'none',
            fontFamily: 'inherit',
            minHeight: 44,
            px: 0.5,
            fontSize: { xs: '1.1rem', sm: '1.3rem' },
            fontWeight: 800,
            letterSpacing: -0.4,
            lineHeight: 1.15,
            color: 'text.primary',
            cursor: 'pointer',
            whiteSpace: 'nowrap',
            transition: 'color 0.15s ease',
            '&:hover': { color: 'primary.light' },
            '&:focus-visible': {
              outline: '2px solid',
              outlineColor: 'primary.light',
              outlineOffset: 4,
              borderRadius: 1,
            },
          }}
        >
          {animateLabel ? (
            // Mismo tratamiento que el mes del weekstrip de /planta: el label
            // nuevo entra desde abajo mientras el anterior sale hacia arriba.
            // El espaciador invisible fija el ancho para que las flechas no
            // salten cuando el nombre del mes cambia de largo.
            <Box component="span" sx={{ position: 'relative', display: 'inline-flex', alignItems: 'center' }}>
              <Box component="span" aria-hidden sx={{ visibility: 'hidden', whiteSpace: 'nowrap' }}>
                {periodLabel}
              </Box>
              <AnimatePresence initial={false}>
                <motion.span
                  key={periodLabel}
                  aria-hidden
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.18, ease: 'easeOut' }}
                  style={{
                    position: 'absolute',
                    inset: 0,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {periodLabel}
                </motion.span>
              </AnimatePresence>
            </Box>
          ) : (
            periodLabel
          )}
          <ExpandMoreIcon sx={{ fontSize: { xs: 18, sm: 20 }, opacity: 0.45 }} />
        </Typography>

        {/* Flechas agrupadas: menos recorrido de mouse, un solo control */}
        <Box
          sx={{
            display: 'inline-flex',
            alignItems: 'center',
            borderRadius: 999,
            border: '1px solid',
            borderColor: 'divider',
            bgcolor: alpha(theme.palette.common.white, 0.03),
            overflow: 'hidden',
          }}
        >
          <Tooltip title="Mes anterior (←)" enterDelay={600}>
            <IconButton onClick={goPrev} sx={arrowSx} aria-label="Mes anterior">
              <ChevronLeftIcon fontSize="small" />
            </IconButton>
          </Tooltip>
          <Box sx={{ width: '1px', alignSelf: 'stretch', my: 1, bgcolor: 'divider' }} />
          <Tooltip title="Mes siguiente (→)" enterDelay={600}>
            <span>
              <IconButton
                onClick={goNext}
                disabled={disabledNext}
                sx={arrowSx}
                aria-label="Mes siguiente"
              >
                <ChevronRightIcon fontSize="small" />
              </IconButton>
            </span>
          </Tooltip>
        </Box>

        {/* Reset rápido al mes actual: sólo cuando no estamos en el mes actual.
            Mostrarlo deshabilitado ocupaba ancho útil en pantallas de 320 px. */}
        {!isCurrentMonth && (
          <Button
            onClick={goCurrent}
            size="small"
            sx={{
              minWidth: 0,
              px: 1.25,
              height: 36,
              borderRadius: 999,
              fontSize: '0.75rem',
              fontWeight: 700,
              color: 'primary.light',
              bgcolor: alpha(theme.palette.primary.main, 0.12),
              border: '1px solid',
              borderColor: alpha(theme.palette.primary.main, 0.25),
              '&:hover': { bgcolor: alpha(theme.palette.primary.main, 0.22) },
            }}
          >
            Hoy
          </Button>
        )}
        </Box>
      ) : (
        <Box
          sx={{
            maxWidth: PAGE_MAX_WIDTH_WIDE,
            mx: 'auto',
            px: 1,
            py: 1,
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
            <IconButton
              onClick={goPrev}
              aria-label="Mes anterior"
              sx={{
                width: 44,
                height: 44,
                flexShrink: 0,
                borderRadius: 2,
                color: 'text.secondary',
                '&:active': { bgcolor: alpha(theme.palette.primary.main, 0.14) },
                '@media (hover: hover)': {
                  '&:hover': { color: 'primary.light', bgcolor: alpha(theme.palette.primary.main, 0.12) },
                },
              }}
            >
              <ChevronLeftIcon />
            </IconButton>

            <Box sx={{ flex: 1, display: 'grid', gridTemplateColumns: '0.95fr 1.35fr 0.95fr', gap: 0.75, minWidth: 0 }}>
            {mobileCells.map((cell) => (
              <ButtonBase
                key={`${cell.year}-${cell.month}`}
                onClick={cell.onClick}
                disabled={cell.disabled}
                aria-pressed={cell.selected}
                aria-current={cell.selected ? 'true' : undefined}
                aria-haspopup={cell.selected ? 'menu' : undefined}
                aria-expanded={cell.selected ? Boolean(pickerAnchor) : undefined}
                aria-label={cell.selected
                  ? `${getMonthName(cell.month)} ${cell.year}${cell.isCurrent ? ', mes actual' : ''}. Abrir selector de período`
                  : `Ir a ${getMonthName(cell.month)} ${cell.year}`}
                sx={{
                  position: 'relative',
                  minHeight: 46,
                  minWidth: 0,
                  px: 0.5,
                  py: 0.65,
                  borderRadius: 2,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  textAlign: 'center',
                  color: cell.selected ? 'common.white' : 'text.secondary',
                  bgcolor: cell.selected ? 'primary.main' : 'transparent',
                  boxShadow: cell.selected
                    ? `0 4px 14px ${alpha(theme.palette.primary.main, 0.45)}, inset 0 1px 0 ${alpha('#ffffff', 0.18)}`
                    : 'none',
                  opacity: cell.disabled ? 0.38 : 1,
                  transition: 'background-color 120ms ease, color 120ms ease, box-shadow 120ms ease, transform 120ms ease',
                  '&:active': {
                    transform: cell.disabled ? 'none' : 'scale(0.96)',
                    bgcolor: cell.selected ? 'primary.dark' : alpha(theme.palette.primary.main, 0.14),
                  },
                  '@media (hover: hover)': {
                    '&:hover': {
                      color: cell.selected ? 'common.white' : 'primary.light',
                      bgcolor: cell.selected ? 'primary.main' : alpha(theme.palette.primary.main, 0.12),
                    },
                  },
                  '&.Mui-focusVisible': {
                    outline: `2px solid ${alpha(theme.palette.primary.light, 0.8)}`,
                    outlineOffset: 2,
                  },
                }}
              >
                <Box
                  component="span"
                  sx={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    minWidth: 0,
                    lineHeight: 1,
                  }}
                >
                  <Typography
                    component="span"
                    sx={{
                      fontSize: cell.selected ? 14 : 12.5,
                      fontWeight: 800,
                      letterSpacing: 0.5,
                      lineHeight: 1,
                      color: 'inherit',
                    }}
                  >
                    {cell.label}
                  </Typography>
                  <Typography
                    component="span"
                    sx={{
                      mt: 0.3,
                      fontSize: 11,
                      fontWeight: 600,
                      letterSpacing: 0.2,
                      lineHeight: 1.1,
                      color: cell.selected ? alpha('#fff', 0.78) : 'text.disabled',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {cell.year}
                  </Typography>
                </Box>
                {cell.selected && (
                  <ExpandMoreIcon
                    sx={{
                      position: 'absolute',
                      right: 7,
                      top: '50%',
                      transform: 'translateY(-50%)',
                      fontSize: 14,
                      opacity: 0.7,
                      pointerEvents: 'none',
                    }}
                  />
                )}
              </ButtonBase>
            ))}
          </Box>

          <IconButton
            onClick={goNext}
            disabled={disabledNext}
            aria-label="Mes siguiente"
            sx={{
              width: 44,
              height: 44,
              flexShrink: 0,
              borderRadius: 2,
              color: 'text.secondary',
              '&:active': { bgcolor: alpha(theme.palette.primary.main, 0.14) },
              '@media (hover: hover)': {
                '&:hover': { color: 'primary.light', bgcolor: alpha(theme.palette.primary.main, 0.12) },
              },
            }}
          >
            <ChevronRightIcon />
          </IconButton>
          </Box>

          {!isCurrentMonth && (
            <Button
              fullWidth
              onClick={goCurrent}
              sx={{
                mt: 0.75,
                minHeight: 44,
                borderRadius: 2,
                textTransform: 'none',
                fontWeight: 700,
                color: 'primary.light',
                bgcolor: alpha(theme.palette.primary.main, 0.12),
                border: '1px solid',
                borderColor: alpha(theme.palette.primary.main, 0.25),
                '&:hover': { bgcolor: alpha(theme.palette.primary.main, 0.22) },
              }}
            >
              Volver a hoy
            </Button>
          )}
        </Box>
      )}

      {/* Selector directo de mes / año */}
      <Menu
        anchorEl={pickerAnchor}
        open={Boolean(pickerAnchor)}
        onClose={closePicker}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
        transformOrigin={{ vertical: 'top', horizontal: 'center' }}
        PaperProps={{
          sx: {
            mt: 1,
            p: 1.5,
            width: 268,
            borderRadius: 3,
            bgcolor: 'background.paper',
            border: '1px solid',
            borderColor: 'divider',
          },
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
          <IconButton
            size="small"
            onClick={() => setPickerYear((y) => y - 1)}
            aria-label="Año anterior"
            sx={{ color: 'text.secondary' }}
          >
            <ChevronLeftIcon fontSize="small" />
          </IconButton>
          <Typography sx={{ fontWeight: 700, fontSize: '0.95rem' }}>{pickerYear}</Typography>
          <IconButton
            size="small"
            onClick={() => setPickerYear((y) => y + 1)}
            disabled={disabledNext && pickerYear >= year}
            aria-label="Año siguiente"
            sx={{ color: 'text.secondary' }}
          >
            <ChevronRightIcon fontSize="small" />
          </IconButton>
        </Box>

        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 0.5 }}>
          {MONTHS.map((name, i) => {
            const m = i + 1;
            const selected = m === month && pickerYear === year;
            return (
              <Button
                key={name}
                onClick={() => selectMonth(m)}
                disabled={isBeyondCap(m, pickerYear)}
                aria-pressed={selected}
                aria-label={name}
                sx={{
                  minWidth: 0,
                  px: 0,
                  py: 0.75,
                  borderRadius: 1.5,
                  fontSize: '0.75rem',
                  fontWeight: selected ? 700 : 500,
                  color: selected ? 'common.white' : 'text.secondary',
                  bgcolor: selected ? 'primary.main' : 'transparent',
                  '&:hover': {
                    bgcolor: selected
                      ? 'primary.dark'
                      : alpha(theme.palette.primary.main, 0.14),
                    color: selected ? 'common.white' : 'primary.light',
                  },
                }}
              >
                {name.slice(0, 3)}
              </Button>
            );
          })}
        </Box>
      </Menu>
    </Box>
  );
};

export default MonthNav;
