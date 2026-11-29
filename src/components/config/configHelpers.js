// Constantes y helpers compartidos por la vista mobile y desktop de Configuración.

import { paths } from '../../navigation/paths';

export const DAYS_SHORT = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

export const MODULES = {
  [paths.home]: 'Home',
  [paths.expenses]: 'Gastos',
  [paths.income]: 'Ingresos',
  [paths.cards]: 'Tarjetas',
  [paths.savings]: 'Ahorros',
  [paths.habits]: 'Hábitos',
  [paths.plants]: 'Plantas',
  [paths.settings]: 'Configuración',
};

// Notificaciones viejas guardaron la URL legacy como destino. Para mostrarlas
// con el mismo label, se normaliza antes de buscar en MODULES.
const LEGACY_PATHS = {
  '/gastos': paths.expenses,
  '/ingresos': paths.income,
  '/tarjetas': paths.cards,
  '/ahorros': paths.savings,
  '/Habitos': paths.habits,
  '/plantas': paths.plants,
  '/Configuracion': paths.settings,
};

export const moduleLabel = (path) => MODULES[LEGACY_PATHS[path] || path] || path;

export const SLOT_LABELS = {
  morning: '09:00',
  midday: '12:00',
  evening: '18:00',
  night: '22:00',
};

export const BACKUP_FREQUENCIES = [
  { value: 'daily', label: 'Diario' },
  { value: 'weekly', label: 'Semanal' },
  { value: 'monthly', label: 'Mensual' },
];

export const slotLabel = (slot) => SLOT_LABELS[slot] || slot;

export const frequencyLabel = (value) =>
  BACKUP_FREQUENCIES.find((f) => f.value === value)?.label || 'Diario';

// El cumpleaños se guarda como "DD/MM" (sin año). El input date necesita un año:
// usamos uno fijo y lo descartamos al guardar.
export const birthdayToInput = (birthday) => {
  if (!birthday) return '';
  const [d, m] = birthday.split('/');
  if (!d || !m) return '';
  return `2000-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
};

export const inputToBirthday = (value) => {
  const [, m, d] = value.split('-');
  return `${d}/${m}`;
};

// Última copia en formato corto: { label: "Hoy" | "Ayer" | "18 oct", time: "14:32" }.
export const formatLastBackup = (iso) => {
  if (!iso) return { label: 'Nunca', time: '' };
  const date = new Date(iso);
  if (isNaN(date.getTime())) return { label: 'Nunca', time: '' };

  const time = date.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hour12: false });
  const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const today = new Date();
  const diffDays = Math.round((startOfDay(today) - startOfDay(date)) / 86400000);

  if (diffDays === 0) return { label: 'Hoy', time };
  if (diffDays === 1) return { label: 'Ayer', time };

  const months = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  const label = date.getFullYear() === today.getFullYear()
    ? `${date.getDate()} ${months[date.getMonth()]}`
    : `${date.getDate()} ${months[date.getMonth()]} ${date.getFullYear()}`;
  return { label, time };
};
