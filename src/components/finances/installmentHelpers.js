// Helpers puros para programar cuotas de tarjeta.
// Se mantienen fuera del wizard para poder testear los bordes de fecha y
// redondeo sin montar React.

// Suma meses sin desbordar fin de mes: 31/01 + 1 mes = 28/02 (o 29/02),
// no 03/03.
export const addMonthsClamped = (date, months) => {
  const target = new Date(date.getFullYear(), date.getMonth() + months, 1);
  const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  return new Date(
    target.getFullYear(),
    target.getMonth(),
    Math.min(date.getDate(), lastDay)
  );
};

// Divide un monto en cuotas de 2 decimales sin perder centavos: la última
// cuota absorbe la diferencia del redondeo.
export const splitInstallments = (amount, count) => {
  const totalCents = Math.round(Number(amount || 0) * 100);
  const baseCents = Math.floor(totalCents / count);
  return Array.from({ length: count }, (_, index) => (
    (index === count - 1 ? totalCents - baseCents * (count - 1) : baseCents) / 100
  ));
};
