// Números con formato español ("0,4") y un guion si no hay dato
export function formatValue(value: number | null | undefined, decimals = 0) {
  if (value == null) return "–";
  return value.toLocaleString("es-ES", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

const MINUTE_MS = 60 * 1000;

// Hace cuánto pasó algo: "ahora mismo", "hace 35 min", "hace 2 h", "hace 1 día"
export function timeAgo(iso: string, now = new Date()) {
  const minutes = Math.max(0, Math.round((now.getTime() - new Date(iso).getTime()) / MINUTE_MS));
  if (minutes < 1) return "ahora mismo";
  if (minutes < 60) return `hace ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `hace ${hours} h`;
  const days = Math.floor(hours / 24);
  return `hace ${days} ${days === 1 ? "día" : "días"}`;
}

// Cuánto falta para algo: "3 h 25 min", "2 h", "40 min"
export function timeLeft(iso: string, now = new Date()) {
  const minutes = Math.max(0, Math.round((new Date(iso).getTime() - now.getTime()) / MINUTE_MS));
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? `${hours} h ${rest} min` : `${hours} h`;
}

// Hora de Canarias: "15:10"
export function clockTime(date: string | Date) {
  return new Date(date).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit", timeZone: "Atlantic/Canary" });
}
