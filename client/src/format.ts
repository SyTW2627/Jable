// Números con formato español ("0,4") y un guion si no hay dato
export function formatValue(value: number | null | undefined, decimals = 0) {
  if (value == null) return "–";
  return value.toLocaleString("es-ES", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}
