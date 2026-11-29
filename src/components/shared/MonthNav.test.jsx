import React from 'react';
import { render, fireEvent } from '@testing-library/react';
import { ThemeProvider, createTheme } from '@mui/material/styles';
import MonthNav from './MonthNav';

const theme = createTheme();

const setup = (props) => render(
  <ThemeProvider theme={theme}>
    <MonthNav
      year={2026}
      month={6}
      onMonthChange={jest.fn()}
      onYearChange={jest.fn()}
      onJump={jest.fn()}
      {...props}
    />
  </ThemeProvider>
);

describe('MonthNav keyboard navigation at year boundaries', () => {
  it('ArrowLeft en enero cambia a diciembre del año anterior en una sola operación', () => {
    const onJump = jest.fn();
    const onMonthChange = jest.fn();
    const onYearChange = jest.fn();
    setup({ month: 1, onJump, onMonthChange, onYearChange });

    fireEvent.keyDown(window, { key: 'ArrowLeft' });

    expect(onJump).toHaveBeenCalledWith(12, 2025);
    expect(onMonthChange).not.toHaveBeenCalled();
    expect(onYearChange).not.toHaveBeenCalled();
  });

  it('ArrowRight en diciembre cambia a enero del año siguiente en una sola operación', () => {
    const onJump = jest.fn();
    const onMonthChange = jest.fn();
    const onYearChange = jest.fn();
    setup({ month: 12, onJump, onMonthChange, onYearChange });

    fireEvent.keyDown(window, { key: 'ArrowRight' });

    expect(onJump).toHaveBeenCalledWith(1, 2027);
    expect(onMonthChange).not.toHaveBeenCalled();
    expect(onYearChange).not.toHaveBeenCalled();
  });

  it('dentro del año sigue usando onMonthChange', () => {
    const onJump = jest.fn();
    const onMonthChange = jest.fn();
    setup({ month: 6, onJump, onMonthChange });

    fireEvent.keyDown(window, { key: 'ArrowLeft' });
    expect(onMonthChange).toHaveBeenCalledWith(5);
    expect(onJump).not.toHaveBeenCalled();
  });
});
