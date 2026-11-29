// Proporción de materia seca esperada sobre el peso húmedo inicial. El peso
// seco estimado de una cosecha es el 22% del primer pesaje húmedo.
export const DRY_WEIGHT_RATIO = 0.22;

// Peso seco estimado a partir del peso húmedo inicial (redondeado al gramo).
export function getEstimatedDryWeight(pesoHumedo) {
  const wet = Number(pesoHumedo);
  if (!Number.isFinite(wet) || wet <= 0) return null;
  return Math.round(wet * DRY_WEIGHT_RATIO);
}
