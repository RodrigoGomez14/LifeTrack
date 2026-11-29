import React from 'react';
import { render, fireEvent, screen } from '@testing-library/react';
import { ThemeProvider, createTheme } from '@mui/material/styles';
import WeekStrip, { getActivityIndicators } from './WeekStrip';

const theme = createTheme({ palette: { mode: 'dark' } });

const DAYS_FULL = ['DOM', 'LUN', 'MAR', 'MIÉ', 'JUE', 'VIE', 'SÁB'];

// Lunes de la semana visible al montar: el strip se centra en el día
// seleccionado, que por defecto es hoy.
const currentWeekMonday = () => {
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const day = now.getDay();
  const monday = new Date(now);
  monday.setDate(now.getDate() + (day === 0 ? -6 : 1 - day));
  return monday;
};

const dayButton = (date) =>
  screen.getByRole('button', { name: `${DAYS_FULL[date.getDay()]} ${date.getDate()}` });

const renderStrip = (props = {}) => {
  const onDaySelect = jest.fn();
  const onGoToToday = jest.fn();
  render(
    <ThemeProvider theme={theme}>
      <WeekStrip
        allPlants={[]}
        selectedDay={new Date()}
        onDaySelect={onDaySelect}
        onGoToToday={onGoToToday}
        showMonthLabel
        followSelectedDay
        {...props}
      />
    </ThemeProvider>
  );
  return { onDaySelect, onGoToToday };
};

beforeEach(() => {
  window.matchMedia = window.matchMedia || ((query) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  }));

  global.ResizeObserver = class {
    constructor(callback) {
      this.callback = callback;
    }
    observe() {
      this.callback([{ contentRect: { width: 350 } }]);
    }
    unobserve() {}
    disconnect() {}
  };
});

describe('WeekStrip — doble tap para volver a hoy', () => {
  it('un solo tap selecciona el día', () => {
    const { onDaySelect, onGoToToday } = renderStrip();
    fireEvent.click(dayButton(currentWeekMonday()));

    expect(onDaySelect).toHaveBeenCalledTimes(1);
    expect(onGoToToday).not.toHaveBeenCalled();
  });

  it('dos taps seguidos sobre el mismo día vuelven a hoy', () => {
    const { onDaySelect, onGoToToday } = renderStrip();
    const button = dayButton(currentWeekMonday());

    fireEvent.click(button);
    fireEvent.click(button);

    expect(onGoToToday).toHaveBeenCalledTimes(1);
    // El segundo tap no vuelve a seleccionar el día: manda "hoy".
    expect(onDaySelect).toHaveBeenCalledTimes(1);
  });

  it('dos taps sobre días distintos no disparan el atajo', () => {
    const { onDaySelect, onGoToToday } = renderStrip();
    const monday = currentWeekMonday();
    const tuesday = new Date(monday);
    tuesday.setDate(monday.getDate() + 1);

    fireEvent.click(dayButton(monday));
    fireEvent.click(dayButton(tuesday));

    expect(onGoToToday).not.toHaveBeenCalled();
    expect(onDaySelect).toHaveBeenCalledTimes(2);
  });
});

describe('WeekStrip — indicadores del día', () => {
  const day = new Date(2026, 10, 10);

  it('no muestra fotos ni logs como indicadores', () => {
    const plant = {
      images: { a: { date: '10/11/2026' } },
      logs: { b: { date: '10/11/2026' } },
    };

    expect(getActivityIndicators(day, [plant])).toEqual([]);
  });

  it('mantiene las acciones puntuales', () => {
    const plant = {
      irrigations: { a: { date: '10/11/2026' } },
      prunings: { b: { date: '10/11/2026' } },
      insecticides: { c: { date: '10/11/2026' } },
      transplants: { d: { date: '10/11/2026' } },
    };

    expect(getActivityIndicators(day, [plant])).toEqual([
      '#2196F3',
      '#4CAF50',
      '#FF5722',
      '#9C27B0',
    ]);
  });
});
