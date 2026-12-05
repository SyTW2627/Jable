// Tipos de reporte en el cliente: textos, duración y opciones de la ventana para reportar.
// La duración la decide el servidor (server/src/reports.ts); aquí se repite para poder decir
// "caduca a las 15:10" antes de publicar.
import { Car, CircleCheck, Flag, Shell, Trash2, TriangleAlert, Users, Waves, type LucideIcon } from "lucide-react";
import type { ReportType } from "./types";

export const REPORT_HOURS: Record<ReportType, number> = {
  RED_FLAG: 4, YELLOW_FLAG: 4, GREEN_FLAG: 4, JELLYFISH: 6, CROWDED: 3, PARKING_FULL: 2,
  ROUGH_SEA: 3, STRONG_CURRENT: 3, DIRTY: 12, ALL_GOOD: 4, OTHER: 3,
};

export const JELLYFISH_LEVELS = ["Alguna suelta", "Bastantes", "Muchas"]; // niveles 1, 2 y 3

const labels: Record<ReportType, string> = {
  RED_FLAG: "Bandera roja",
  YELLOW_FLAG: "Bandera amarilla",
  GREEN_FLAG: "Bandera verde",
  JELLYFISH: "Medusas",
  CROWDED: "Mucha gente",
  PARKING_FULL: "Aparcamiento lleno",
  ROUGH_SEA: "Mar revuelto",
  STRONG_CURRENT: "Corriente fuerte",
  DIRTY: "Suciedad o algas",
  ALL_GOOD: "Todo en orden",
  OTHER: "Otro aviso",
};

// "Bandera roja", "Medusas: bastantes"…
export function reportLabel(type: ReportType, level: number | null = null) {
  if (type === "JELLYFISH" && level) return `Medusas: ${JELLYFISH_LEVELS[level - 1]?.toLowerCase() ?? "alguna suelta"}`;
  return labels[type];
}

// Opciones de la ventana para reportar: la bandera es una sola opción y luego se elige el color
export type ReportChoice = "FLAG" | "JELLYFISH" | "CROWDED" | "PARKING_FULL" | "ROUGH_SEA" | "STRONG_CURRENT" | "DIRTY" | "ALL_GOOD";

export const reportChoices: { choice: ReportChoice; label: string; hours: number }[] = [
  { choice: "FLAG", label: "Bandera", hours: REPORT_HOURS.GREEN_FLAG },
  { choice: "JELLYFISH", label: "Medusas", hours: REPORT_HOURS.JELLYFISH },
  { choice: "CROWDED", label: "Mucha gente", hours: REPORT_HOURS.CROWDED },
  { choice: "PARKING_FULL", label: "Aparcamiento lleno", hours: REPORT_HOURS.PARKING_FULL },
  { choice: "ROUGH_SEA", label: "Mar revuelto", hours: REPORT_HOURS.ROUGH_SEA },
  { choice: "STRONG_CURRENT", label: "Corriente fuerte", hours: REPORT_HOURS.STRONG_CURRENT },
  { choice: "DIRTY", label: "Suciedad o algas", hours: REPORT_HOURS.DIRTY },
  { choice: "ALL_GOOD", label: "Todo en orden", hours: REPORT_HOURS.ALL_GOOD },
];

export const flagColors: { type: ReportType; label: string }[] = [
  { type: "GREEN_FLAG", label: "Verde" },
  { type: "YELLOW_FLAG", label: "Amarilla" },
  { type: "RED_FLAG", label: "Roja" },
];

// Icono y color de cada tipo (las banderas, con su color; el resto, en el color de la interfaz)
export const reportIcons: Record<ReportType, { Icon: LucideIcon; color: string }> = {
  RED_FLAG: { Icon: Flag, color: "text-danger" },
  YELLOW_FLAG: { Icon: Flag, color: "text-warning" },
  GREEN_FLAG: { Icon: Flag, color: "text-success" },
  JELLYFISH: { Icon: Shell, color: "text-primary" },
  CROWDED: { Icon: Users, color: "text-primary" },
  PARKING_FULL: { Icon: Car, color: "text-primary" },
  ROUGH_SEA: { Icon: Waves, color: "text-primary" },
  STRONG_CURRENT: { Icon: TriangleAlert, color: "text-primary" },
  DIRTY: { Icon: Trash2, color: "text-primary" },
  ALL_GOOD: { Icon: CircleCheck, color: "text-success" },
  OTHER: { Icon: TriangleAlert, color: "text-primary" },
};

export const choiceIcons: Record<ReportChoice, LucideIcon> = {
  FLAG: Flag, JELLYFISH: Shell, CROWDED: Users, PARKING_FULL: Car,
  ROUGH_SEA: Waves, STRONG_CURRENT: TriangleAlert, DIRTY: Trash2, ALL_GOOD: CircleCheck,
};

// "Carla Rodríguez Pérez" → "Carla R." (igual que el servidor: así se publica el autor)
export function shortName(name: string) {
  const [first = "", second] = name.trim().split(/\s+/);
  return second ? `${first} ${second[0]!.toUpperCase()}.` : first;
}
