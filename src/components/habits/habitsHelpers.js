// Formatea una fecha como YYYY-MM-DD para usar como clave del store de hábitos.
export const formatDate = (date) => {
  const d = new Date(date);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

// Parsea una clave YYYY-MM-DD como fecha local (no UTC). `new Date(str)` en
// JavaScript interpreta el formato date-only como UTC y en Argentina corre un
// día para atrás.
export const parseHabitDateKey = (key) => {
  const [year, month, day] = String(key || '').split('-').map(Number);
  if (!year || !month || !day) return null;
  return new Date(year, month - 1, day);
};

// Rachas actual y más larga de un hábito, calculadas desde las completions.
// `today` se puede inyectar para tests.
export const computeHabitStreaks = (habitId, completed, today = new Date()) => {
  const days = Object.keys(completed || {})
    .filter((dateKey) => completed[dateKey]?.[habitId])
    .sort();

  const dates = days.map(parseHabitDateKey).filter(Boolean).sort((a, b) => a - b);
  const total = dates.length;
  if (total === 0) return { current: 0, longest: 0, total: 0 };

  const dateSet = new Set(days);

  // Racha actual: hoy o ayer, y hacia atrás sin cortes.
  const todayDate = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  let current = 0;
  let cursor = new Date(todayDate);
  if (!dateSet.has(formatDate(cursor))) {
    cursor.setDate(cursor.getDate() - 1);
    if (!dateSet.has(formatDate(cursor))) {
      cursor = null;
    }
  }
  while (cursor && dateSet.has(formatDate(cursor))) {
    current += 1;
    cursor.setDate(cursor.getDate() - 1);
  }

  // Racha más larga: recorre las fechas ordenadas buscando días consecutivos.
  let longest = 0;
  let run = 0;
  let previous = null;
  dates.forEach((date) => {
    const expectedNext = previous
      ? new Date(previous.getFullYear(), previous.getMonth(), previous.getDate() + 1)
      : null;
    run = expectedNext && expectedNext.getTime() === date.getTime() ? run + 1 : 1;
    longest = Math.max(longest, run);
    previous = date;
  });

  return { current, longest, total };
};

// Devuelve { start, end } de la semana ISO (lunes 00:00 → domingo 23:59:59) que contiene la fecha.
export const getWeekRange = (date) => {
  const day = date.getDay();
  const diff = date.getDate() - day + (day === 0 ? -6 : 1);

  const weekStart = new Date(date);
  weekStart.setDate(diff);
  weekStart.setHours(0, 0, 0, 0);

  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekStart.getDate() + 6);
  weekEnd.setHours(23, 59, 59, 999);

  return { start: weekStart, end: weekEnd };
};

// Determina si un hábito aplica para una fecha dada según su frecuencia y la fecha de creación.
export const shouldShowHabitForDate = (habit, date) => {
  if (habit.createdAt) {
    const createdDate = new Date(habit.createdAt);
    createdDate.setHours(0, 0, 0, 0);
    const checkDate = new Date(date);
    checkDate.setHours(0, 0, 0, 0);
    if (checkDate < createdDate) return false;
  }

  const dayOfWeek = date.getDay();
  const dayOfMonth = date.getDate();
  const month = date.getMonth() + 1;

  switch (habit.frequency) {
    case 'daily':
      return true;
    case 'weekdays':
      return dayOfWeek >= 1 && dayOfWeek <= 5;
    case 'weekends':
      return dayOfWeek === 0 || dayOfWeek === 6;
    case 'custom':
      return Array.isArray(habit.customDays) && habit.customDays.includes(dayOfWeek);
    case 'monthly':
      return Array.isArray(habit.monthlyDays) && habit.monthlyDays.includes(dayOfMonth);
    case 'yearly': {
      const isCorrectMonth = Array.isArray(habit.yearlyMonths) && habit.yearlyMonths.includes(month);
      const isCorrectDay = Array.isArray(habit.yearlyDays) && habit.yearlyDays.includes(dayOfMonth);
      return isCorrectMonth && isCorrectDay;
    }
    default:
      return true;
  }
};

// `true` si la fecha es hoy (compara solo año/mes/día).
export const isToday = (date) => {
  const today = new Date();
  return date.getDate() === today.getDate() &&
         date.getMonth() === today.getMonth() &&
         date.getFullYear() === today.getFullYear();
};

// "12 - 18 de marzo 2025" o "29 marzo - 4 abril 2025" cuando cruza meses.
export const formatWeekRangeDisplay = (date) => {
  const { start, end } = getWeekRange(date);
  const startDay = start.getDate();
  const endDay = end.getDate();
  const startMonth = start.toLocaleString('es-ES', { month: 'long' });
  const endMonth = end.toLocaleString('es-ES', { month: 'long' });
  const year = start.getFullYear();

  if (startMonth === endMonth) {
    return `${startDay} - ${endDay} de ${startMonth} ${year}`;
  }
  return `${startDay} ${startMonth} - ${endDay} ${endMonth} ${year}`;
};

// Colores y etiquetas por nivel de dificultad (1-5).
export const DIFFICULTY_COLORS = {
  1: '#4caf50',
  2: '#8bc34a',
  3: '#ff9800',
  4: '#f44336',
  5: '#9c27b0',
};

export const DIFFICULTY_LABELS = {
  1: 'Muy Fácil',
  2: 'Fácil',
  3: 'Moderado',
  4: 'Difícil',
  5: 'Muy Difícil',
};

export const getDifficultyColor = (difficulty) => DIFFICULTY_COLORS[difficulty] || DIFFICULTY_COLORS[1];

export const getDifficultyLabel = (difficulty) => DIFFICULTY_LABELS[difficulty] || DIFFICULTY_LABELS[1];

// Texto legible de la frecuencia de un hábito.
export const getFrequencyText = (habit) => {
  switch (habit.frequency) {
    case 'daily':
      return 'Diario';
    case 'weekdays':
      return 'Lunes a Viernes';
    case 'weekends':
      return 'Fines de semana';
    case 'custom': {
      const dayNames = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
      const sorted = [...(habit.customDays || [])].sort((a, b) => a - b);
      return sorted.map((d) => dayNames[d]).join(', ');
    }
    case 'monthly': {
      const sorted = [...(habit.monthlyDays || [])].sort((a, b) => a - b);
      return `Día${sorted.length > 1 ? 's' : ''} ${sorted.join(', ')}`;
    }
    case 'yearly': {
      const months = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
      const sortedMonths = [...(habit.yearlyMonths || [])].sort((a, b) => a - b);
      return sortedMonths.map((m) => months[m - 1]).join(', ');
    }
    default:
      return 'No definida';
  }
};
