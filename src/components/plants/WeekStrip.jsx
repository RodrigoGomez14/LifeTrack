import React, { useState, useMemo, useRef, useCallback, useEffect, useLayoutEffect } from 'react';
import { Box, Typography, IconButton, ButtonBase } from '@mui/material';
import useMediaQuery from '@mui/material/useMediaQuery';
import { useTheme, alpha } from '@mui/material/styles';
import { motion, AnimatePresence, useMotionValue, animate } from 'framer-motion';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';

const DAYS_SHORT = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
const DAYS_FULL = ['DOM', 'LUN', 'MAR', 'MIÉ', 'JUE', 'VIE', 'SÁB'];

// Ventana para reconocer un doble tap sobre el mismo día (mobile).
const DOUBLE_TAP_MS = 320;

const getWeekDates = (weekOffset = 0) => {
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const dayOfWeek = now.getDay();
  const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const monday = new Date(now);
  monday.setDate(now.getDate() + mondayOffset + weekOffset * 7);
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    return d;
  });
};

const sameDay = (a, b) => a && b && a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

// Semana (offset relativo a la semana actual) a la que pertenece una fecha.
const getWeekOffsetForDate = (date) => {
  const mondayOf = (value) => {
    const d = new Date(value);
    d.setHours(0, 0, 0, 0);
    const day = d.getDay();
    d.setDate(d.getDate() + (day === 0 ? -6 : 1 - day));
    return d;
  };
  const diffDays = Math.round((mondayOf(date) - mondayOf(new Date())) / 86400000);
  return Math.round(diffDays / 7);
};

const getDayKey = (date) => {
  const d = String(date.getDate()).padStart(2, '0');
  const m = String(date.getMonth() + 1).padStart(2, '0');
  return `${d}/${m}/${date.getFullYear()}`;
};

const normalizeDate = (dateStr) => {
  if (!dateStr) return '';
  const parts = dateStr.split('/');
  if (parts.length !== 3) return dateStr;
  return `${parts[0].padStart(2, '0')}/${parts[1].padStart(2, '0')}/${parts[2]}`;
};

const getActivityIndicators = (date, allPlants) => {
  const key = getDayKey(date);
  const indicators = [];
  if (!allPlants) return indicators;
  // Fotos y logs son actividades diarias: no se muestran como puntitos para
  // no tapar las acciones puntuales (riego, poda, insecticida, aditivo,
  // trasplante).
  allPlants.forEach((plant) => {
    ['irrigations', 'prunings', 'insecticides', 'transplants', 'additives'].forEach((prop) => {
      if (plant[prop]) {
        const has = Object.values(plant[prop]).some((e) => normalizeDate(e.date) === key);
        if (has) indicators.push(prop === 'irrigations' ? '#2196F3' : prop === 'prunings' ? '#4CAF50' : prop === 'insecticides' ? '#FF5722' : prop === 'additives' ? '#7CB342' : '#9C27B0');
      }
    });
  });
  return indicators.slice(0, 5);
};

const DayCell = ({ date, isToday, isSelected, indicators, label, onClick, stageColor, dense = false }) => (
  <ButtonBase
    onClick={onClick}
    aria-label={`${label} ${date.getDate()}`}
    aria-pressed={isSelected}
    sx={{
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      cursor: 'pointer',
      flex: 1,
      minHeight: dense ? { xs: 56, sm: 52 } : { xs: 62, sm: 58 },
      py: dense ? 1 : 1.25,
      borderRadius: 0,
      bgcolor: stageColor ? alpha(stageColor, 0.18) : 'transparent',
      transition: 'background-color 120ms ease',
      '&:active': { bgcolor: alpha('#fff', 0.08) },
      '&.Mui-focusVisible': { outline: '2px solid #D4A017', outlineOffset: -2 },
    }}
  >
    <Box sx={{
      width: { xs: 34, sm: 30 }, height: { xs: 34, sm: 30 }, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center',
      fontSize: { xs: 13, sm: 12 }, fontWeight: 700,
      bgcolor: isSelected ? '#D4A017' : isToday ? alpha('#3f51b5', 0.22) : 'transparent',
      color: isSelected ? '#fff' : isToday ? '#9fa8da' : stageColor ? '#fff' : 'text.secondary',
      border: isToday && !isSelected ? '1px solid rgba(121, 134, 203, 0.55)' : '1px solid transparent',
      transition: 'background-color 0.1s, color 0.1s',
    }}>
      {date.getDate()}
    </Box>
    <Box sx={{ display: 'flex', gap: 0.2, justifyContent: 'center', alignItems: 'center', height: 6, mt: 0.4, mb: 0.5 }}>
      {indicators.map((c, j) => (
        <Box key={j} sx={{ width: 4, height: 4, borderRadius: '50%', bgcolor: c }} />
      ))}
    </Box>
    <Typography
      sx={{
        fontSize: { xs: 9.5, sm: 8 },
        fontWeight: 700,
        letterSpacing: 0.3,
        color: isSelected ? '#D4A017' : isToday ? '#9fa8da' : alpha('#fff', 0.5),
        textAlign: 'center',
        whiteSpace: 'nowrap',
        lineHeight: 1,
      }}
    >
      {label}
    </Typography>
  </ButtonBase>
);

const WeekStrip = ({ weekOffset: externalOffset, onWeekChange, allPlants, selectedDay, onDaySelect, onGoToToday, showLabels = true, showMonthLabel = false, dense = false, hideArrows = false, followSelectedDay = false, getStageColor, getIndicators }) => {
  const theme = useTheme();
  const isDesktop = useMediaQuery(theme.breakpoints.up('sm'));
  const arrowSx = { color: 'text.secondary', p: 0.25, borderRadius: '6px', '&:hover': { bgcolor: alpha(theme.palette.action.hover, 0.8) } };
  const touchRef = useRef({ startX: 0, currentX: 0 });
  // Doble tap en un día: atajo a "hoy" (solo mobile, cuando se pasa el handler).
  const lastTapRef = useRef({ key: null, time: 0 });
  const [internalOffset, setInternalOffset] = useState(0);
  const [isGrabbing, setIsGrabbing] = useState(false);
  const containerRef = useRef(null);
  const [containerWidth, setContainerWidth] = useState(0);
  const daySelectedRef = useRef(false);
  const originalDayRef = useRef(null);

  // En modo `followSelectedDay` la semana visible sale directo del día
  // seleccionado: no hay estado intermedio que pueda quedar desincronizado
  // cuando se cruzan varias semanas con el teclado.
  const derivedOffset = followSelectedDay && selectedDay && !isGrabbing
    ? getWeekOffsetForDate(selectedDay)
    : null;

  const offset = externalOffset !== undefined
    ? externalOffset
    : derivedOffset !== null
      ? derivedOffset
      : internalOffset;

  const today = useMemo(() => { const d = new Date(); d.setHours(0,0,0,0); return d; }, []);

  const offsetRef = useRef(offset);
  useLayoutEffect(() => { offsetRef.current = offset; }, [offset]);

  // Mantiene `internalOffset` alineado con el día seleccionado cuando no se
  // está arrastrando. En mobile el WeekStrip no usa `externalOffset`; sin esto,
  // las flechas del teclado cambian el día pero la semana visible no lo sigue,
  // y al empezar un swipe se saltaría a una semana vieja.
  useEffect(() => {
    if (externalOffset !== undefined || isGrabbing || !selectedDay) return;
    const selectedWeek = getWeekOffsetForDate(selectedDay);
    if (selectedWeek === internalOffset) return;
    offsetRef.current = selectedWeek;
    setInternalOffset(selectedWeek);
  }, [externalOffset, internalOffset, isGrabbing, selectedDay]);

  // Última semana que ya quedó renderizada. La transición se dispara cuando
  // cambia este valor, no cuando cambia el día seleccionado.
  const renderedOffsetRef = useRef(offset);
  // El swipe ya anima por su cuenta: evita que el efecto de offset lo duplique.
  const skipSlideRef = useRef(false);

  const prevDates = useMemo(() => getWeekDates(offset - 1), [offset]);
  const currDates = useMemo(() => getWeekDates(offset), [offset]);
  const nextDates = useMemo(() => getWeekDates(offset + 1), [offset]);

  // Referencia del mes de la semana visible. Si la semana cruza de mes/año,
  // se muestra el rango completo para no perder contexto al navegar.
  const monthLabel = useMemo(() => {
    const start = currDates[0];
    const end = currDates[6];
    const monthName = (date) =>
      date.toLocaleDateString('es-ES', { month: 'long' }).replace(/^\w/, (c) => c.toUpperCase());
    const startMonth = monthName(start);
    const endMonth = monthName(end);
    const startYear = start.getFullYear();
    const endYear = end.getFullYear();

    if (start.getMonth() === end.getMonth() && startYear === endYear) {
      return `${startMonth} ${startYear}`;
    }
    if (startYear === endYear) {
      return `${startMonth} – ${endMonth} ${startYear}`;
    }
    return `${startMonth} ${startYear} – ${endMonth} ${endYear}`;
  }, [currDates]);

  const containerWidthRef = useRef(containerWidth);
  useEffect(() => { containerWidthRef.current = containerWidth; }, [containerWidth]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver((e) => setContainerWidth(e[0].contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const translateX = useMotionValue(0);

  const slideAnimationRef = useRef(null);
  const slideRafRef = useRef(null);
  const slideDirectionRef = useRef(null);
  const slideTokenRef = useRef(0);
  const motionRowRef = useRef(null);

  // Desliza el strip una semana completa. La semana nueva entra desde el lado
  // hacia el que se navega (misma sensación que el swipe mobile).
  //
  // `fromCurrent` se usa cuando se invierte una transición que todavía está en
  // curso: arranca desde la posición visual actual para que no haya salto.
  const animateWeekSlide = useCallback((direction, fromCurrent = false, weekDelta = direction) => {
    const cw = containerWidthRef.current || 0;
    if (!cw) return;

    const current = Math.max(-cw, Math.min(cw, translateX.get()));
    const start = fromCurrent ? current + cw * weekDelta : direction * cw;
    const token = ++slideTokenRef.current;

    // Si hay una transición en curso, la cortamos antes de arrancar la nueva
    // para que no compitan dos animaciones sobre el mismo motion value.
    slideAnimationRef.current?.stop?.();
    if (slideRafRef.current) cancelAnimationFrame(slideRafRef.current);

    // Framer Motion aplica el nuevo x recién en el próximo frame. Este layout
    // effect corre antes del paint, así que adelantamos el transform a mano
    // para que no se vea un frame de la semana nueva en reposo (el "pop").
    if (motionRowRef.current) {
      motionRowRef.current.style.transform = `translateX(${start}px)`;
    }

    translateX.jump(start);
    slideDirectionRef.current = direction;
    slideRafRef.current = requestAnimationFrame(() => {
      slideRafRef.current = null;
      slideAnimationRef.current = animate(translateX, 0, {
        type: 'spring',
        stiffness: 170,
        damping: 30,
        mass: 1.2,
        onComplete: () => {
          if (slideTokenRef.current === token) slideDirectionRef.current = null;
        },
      });
    });
  }, [translateX]);

  useEffect(() => () => {
    if (slideRafRef.current) cancelAnimationFrame(slideRafRef.current);
    slideAnimationRef.current?.stop?.();
  }, []);

  // La animación corre cuando cambia la semana visible. El layout effect se
  // ejecuta después de que las filas nuevas están en el DOM y antes del paint,
  // así el primer frame ya muestra la semana correcta.
  useLayoutEffect(() => {
    const previousOffset = renderedOffsetRef.current;
    if (previousOffset === offset) return;
    renderedOffsetRef.current = offset;

    if (skipSlideRef.current) {
      skipSlideRef.current = false;
      return;
    }

    const weekDelta = offset - previousOffset;
    const direction = weekDelta > 0 ? 1 : -1;
    const reversing = slideDirectionRef.current !== null && slideDirectionRef.current !== direction;
    animateWeekSlide(direction, reversing, weekDelta);
  }, [offset, animateWeekSlide]);

  const navigateWeek = useCallback((direction) => {
    if (followSelectedDay && selectedDay) {
      const nextDay = new Date(selectedDay);
      nextDay.setDate(nextDay.getDate() + direction * 7);
      onDaySelect?.(nextDay);
      return;
    }

    if (externalOffset !== undefined) {
      onWeekChange?.(externalOffset + direction);
      return;
    }

    const nextOffset = offsetRef.current + direction;
    offsetRef.current = nextOffset;
    setInternalOffset(nextOffset);
    onWeekChange?.(nextOffset);
  }, [externalOffset, followSelectedDay, onDaySelect, offsetRef, onWeekChange, selectedDay]);

  const handleTouchStart = (e) => {
    touchRef.current = { startX: e.touches[0].clientX, currentX: e.touches[0].clientX };
    daySelectedRef.current = false;
    originalDayRef.current = selectedDay;
    setIsGrabbing(true);
  };

  const handleTouchMove = (e) => {
    if (!touchRef.current) return;
    const delta = e.touches[0].clientX - touchRef.current.startX;
    touchRef.current.currentX = e.touches[0].clientX;
    translateX.set(delta);
    if (!daySelectedRef.current && containerWidthRef.current && Math.abs(delta) > containerWidthRef.current * 0.2) {
      daySelectedRef.current = true;
      const dir = delta > 0 ? -1 : 1;
      const newWeekDates = getWeekDates(offset + dir);
      onDaySelect?.(dir === 1 ? newWeekDates[0] : newWeekDates[6]);
    }
  };

  const handleTouchEnd = () => {
    if (!touchRef.current) return;
    setIsGrabbing(false);
    const delta = touchRef.current.currentX - touchRef.current.startX;
    const threshold = 40;
    if (Math.abs(delta) > threshold) {
      const dir = delta > 0 ? -1 : 1;
      const newOffset = offset + dir;
      // El swipe ya anima abajo: que el efecto de offset no dispare otra.
      skipSlideRef.current = true;
      slideAnimationRef.current?.stop?.();
      if (slideRafRef.current) cancelAnimationFrame(slideRafRef.current);
      const token = ++slideTokenRef.current;
      slideDirectionRef.current = dir;
      translateX.jump(delta + dir * containerWidthRef.current);
      if (followSelectedDay) {
        const newWeekDates = getWeekDates(newOffset);
        onDaySelect?.(dir === 1 ? newWeekDates[0] : newWeekDates[6]);
      }
      if (externalOffset !== undefined) {
        onWeekChange?.(newOffset);
      } else {
        setInternalOffset(newOffset);
        onWeekChange?.(newOffset);
      }
      slideRafRef.current = requestAnimationFrame(() => {
        slideRafRef.current = null;
        slideAnimationRef.current = animate(translateX, 0, {
          type: 'spring',
          stiffness: 170,
          damping: 30,
          mass: 1.2,
          onComplete: () => {
            if (slideTokenRef.current === token) slideDirectionRef.current = null;
          },
        });
      });
    } else {
      if (daySelectedRef.current) {
        onDaySelect?.(originalDayRef.current);
      }
      slideTokenRef.current += 1;
      slideDirectionRef.current = null;
      slideAnimationRef.current?.stop?.();
      slideAnimationRef.current = animate(translateX, 0, { type: 'spring', stiffness: 350, damping: 35, mass: 0.6 });
    }
    touchRef.current = null;
  };

  // Un tap normal selecciona el día; dos taps seguidos sobre el mismo día
  // vuelven a "hoy". Se detecta acá (y no con onDoubleClick) porque en mobile
  // el segundo click llega junto con los eventos táctiles del strip.
  const handleDayClick = useCallback((date) => {
    if (!onGoToToday) {
      onDaySelect?.(date);
      return;
    }
    const key = getDayKey(date);
    const now = Date.now();
    const last = lastTapRef.current;
    if (last.key === key && now - last.time <= DOUBLE_TAP_MS) {
      lastTapRef.current = { key: null, time: 0 };
      onGoToToday();
      return;
    }
    lastTapRef.current = { key, time: now };
    onDaySelect?.(date);
  }, [onDaySelect, onGoToToday]);

  const renderWeekRow = (dates) => {
    if (!containerWidth) return null;
    return (
      <Box sx={{ display: 'flex', justifyContent: 'space-around', width: containerWidth, flexShrink: 0, px: dense ? 0 : isDesktop ? 0.5 : 0 }}>
        {dates.map((date, i) => {
          const isToday = sameDay(date, today);
          const isSelected = sameDay(date, selectedDay);
          const indicators = getIndicators ? getIndicators(date) : getActivityIndicators(date, allPlants);
          return (
            <DayCell
              key={i}
              date={date}
              isToday={isToday}
              isSelected={isSelected}
              indicators={indicators}
              label={DAYS_FULL[date.getDay()]}
              onClick={() => handleDayClick(date)}
              stageColor={getStageColor ? getStageColor(date) : null}
              dense={dense}
            />
          );
        })}
      </Box>
    );
  };

  return (
    <Box sx={{ userSelect: 'none', px: dense ? 0 : isDesktop ? 1 : 0 }}>
      {showMonthLabel && (
        <Box
          sx={{
            position: 'relative',
            px: 2.5,
            py: dense ? 0.75 : 1,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            borderBottom: '1px solid',
            borderColor: 'divider',
            bgcolor: alpha(theme.palette.primary.main, 0.14),
          }}
        >
          {/* Espaciador invisible: mantiene el alto mientras se cruzan los labels. */}
          <Typography
            variant="caption"
            aria-hidden
            sx={{
              fontWeight: 700,
              letterSpacing: 1.2,
              fontSize: { xs: 11, sm: 12 },
              textTransform: 'uppercase',
              color: 'text.primary',
              visibility: 'hidden',
            }}
          >
            {monthLabel}
          </Typography>

          <AnimatePresence initial={false}>
            <motion.div
              key={monthLabel}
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
              }}
            >
              <Typography
                variant="caption"
                sx={{
                  fontWeight: 700,
                  letterSpacing: 1.2,
                  fontSize: { xs: 11, sm: 12 },
                  textTransform: 'uppercase',
                  color: 'text.primary',
                  whiteSpace: 'nowrap',
                }}
              >
                {monthLabel}
              </Typography>
            </motion.div>
          </AnimatePresence>
        </Box>
      )}

      {showLabels && (
        <Box sx={{ display: 'flex', alignItems: 'center', mb: 0.5 }}>
          {isDesktop && !hideArrows && (
            <IconButton size="small" aria-label="Semana anterior" onClick={() => navigateWeek(-1)} sx={arrowSx}>
              <ChevronLeftIcon fontSize="small" />
            </IconButton>
          )}
          <Box sx={{ display: 'flex', justifyContent: 'space-around', flex: 1 }}>
            {DAYS_SHORT.map((d, i) => (
              <Typography key={i} variant="caption" sx={{ fontWeight: 700, fontSize: { xs: 11, sm: 10 }, color: i === 0 || i === 6 ? alpha(theme.palette.text.secondary, 0.6) : 'text.secondary', textAlign: 'center', flex: 1 }}>
                {d}
              </Typography>
            ))}
          </Box>
          {isDesktop && !hideArrows && (
            <IconButton size="small" aria-label="Semana siguiente" onClick={() => navigateWeek(1)} sx={arrowSx}>
              <ChevronRightIcon fontSize="small" />
            </IconButton>
          )}
        </Box>
      )}

      <Box sx={{ display: 'flex', alignItems: 'center', bgcolor: dense ? alpha(theme.palette.common.black, 0.18) : 'transparent' }}>
        {isDesktop && !showLabels && !hideArrows && (
          <IconButton size="small" aria-label="Semana anterior" onClick={() => navigateWeek(-1)} sx={arrowSx}>
            <ChevronLeftIcon fontSize="small" />
          </IconButton>
        )}

        <Box
          ref={containerRef}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          onTouchCancel={handleTouchEnd}
          sx={{
            flex: 1,
            overflow: 'hidden',
            cursor: isGrabbing ? 'grabbing' : 'grab',
            position: 'relative',
            // En mobile el swipe horizontal es nuestro; el vertical sigue
            // scrolleando la página. Sin esto, el navegador se queda con el
            // gesto y la semana nunca cambia.
            touchAction: 'pan-y',
          }}
        >
          {containerWidth > 0 && (
            <motion.div
              ref={motionRowRef}
              style={{ display: 'flex', marginLeft: -containerWidth, x: translateX }}
            >
              {renderWeekRow(prevDates)}
              {renderWeekRow(currDates)}
              {renderWeekRow(nextDates)}
            </motion.div>
          )}
        </Box>

        {isDesktop && !showLabels && !hideArrows && (
          <IconButton size="small" aria-label="Semana siguiente" onClick={() => navigateWeek(1)} sx={arrowSx}>
            <ChevronRightIcon fontSize="small" />
          </IconButton>
        )}
      </Box>
    </Box>
  );
};

export default WeekStrip;
export { getDayKey, getActivityIndicators };
