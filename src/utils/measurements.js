// Reglas de entrada de las mediciones del log diario.
//
// El usuario tipea sólo dígitos y el sistema ubica la coma decimal según la
// cantidad de cifras enteras de cada medición. Así la "," deja de ser un
// carácter que haya que introducir a mano.
//
//   pH     1 cifra entera  + 2 decimales    5,56  ←  "556"
//   pHReg  1 cifra entera  + 2 decimales    6,10  ←  "610"
//   EC     1 cifra entera  + 2 decimales    0,67  ←  "067"
//   PPM    entero, hasta 4 cifras            340  ←  "340"
//   Temp.  2 cifras enteras + 2 decimales   19,3  ←  "193"
export const MEASUREMENT_DIGITS = {
  ph: { intDigits: 1, decimals: 2 },
  phReg: { intDigits: 1, decimals: 2 },
  ec: { intDigits: 1, decimals: 2 },
  ppm: { intDigits: 4, decimals: 0 },
  waterTemp: { intDigits: 2, decimals: 2 },
};

// Deja únicamente los dígitos: sirve tanto para el valor crudo como para uno
// ya formateado ("5,56" → "556").
export const onlyDigits = (value) => String(value ?? '').replace(/\D/g, '');

// Recibe los dígitos (crudos o formateados) y devuelve el valor con la coma
// ubicada según la regla de la medición. Recorta lo que exceda el máximo.
export const formatMeasurementDigits = (value, key) => {
  const rule = MEASUREMENT_DIGITS[key];
  if (!rule) return value == null ? '' : String(value);

  const raw = onlyDigits(value);

  // Sin decimales (PPM): entero, sin ceros a la izquierda.
  if (!rule.decimals) {
    return raw.replace(/^0+(?=\d)/, '').slice(0, rule.intDigits);
  }

  const digits = raw.slice(0, rule.intDigits + rule.decimals);
  if (!digits) return '';

  const int = digits.slice(0, rule.intDigits).replace(/^0+(?=\d)/, '') || '0';
  const decimals = digits.slice(rule.intDigits);
  return decimals ? `${int},${decimals}` : int;
};

// Valor numérico listo para guardar ("5,56" → 5.56). null si no hay número.
export const measurementToNumber = (value) => {
  const normalized = String(value ?? '').replace(',', '.');
  const parsed = Number.parseFloat(normalized);
  return Number.isFinite(parsed) ? parsed : null;
};
