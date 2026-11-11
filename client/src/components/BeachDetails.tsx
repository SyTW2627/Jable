import { useBeaches } from "../store/beaches";
import type { Surface, WaterQuality } from "../types";

const surfaceLabels: Record<Surface, string> = {
  SAND: "Arena",
  PEBBLES: "Callaos",
  ROCK: "Roca",
  MIXED: "Mixta",
};

const waterQualityLabels: Record<WaterQuality, string> = {
  EXCELLENT: "Excelente",
  GOOD: "Buena",
  SUFFICIENT: "Suficiente",
  POOR: "Insuficiente",
};

// null = no lo sabemos
function yesNo(value: boolean | null) {
  if (value === null) return "Sin datos";
  return value ? "Sí" : "No";
}

export default function BeachDetails() {
  const beach = useBeaches((s) => s.selected);

  if (!beach) {
    return (
      <div className="bg-surface rounded-jable shadow-jable-card p-5 text-muted">
        Selecciona una playa en el listado o en el mapa para ver sus detalles.
      </div>
    );
  }

  const items = [
    { label: "Superficie", value: beach.surface ? surfaceLabels[beach.surface] : "Sin datos", icon: "🏖️" },
    { label: "Calidad del agua", value: beach.waterQuality ? waterQualityLabels[beach.waterQuality] : "Sin datos", icon: "💧" },
    { label: "Bandera azul", value: yesNo(beach.blueFlag), icon: "🏳️" },
    { label: "Socorrista", value: yesNo(beach.hasLifeguard), icon: "🛟" },
    { label: "Accesible", value: yesNo(beach.isAccessible), icon: "♿" },
    { label: "Agua tranquila", value: yesNo(beach.calmWater), icon: "🌊" },
    { label: "Surf", value: yesNo(beach.surfSpot), icon: "🏄" },
    { label: "Nudista", value: yesNo(beach.nudism), icon: "🌞" },
    { label: "Aparcamiento", value: yesNo(beach.hasParking), icon: "🅿️" },
    { label: "Duchas", value: yesNo(beach.hasShowers), icon: "🚿" },
    { label: "Chiringuito", value: yesNo(beach.hasBeachBar), icon: "🍹" },
    { label: "Perros", value: yesNo(beach.allowsDogs), icon: "🐕" },
  ];

  return (
    <div className="bg-surface rounded-jable shadow-jable-card p-5">
      <h2 className="text-xl font-bold text-foreground mb-1">
        {beach.name}
      </h2>

      <p className="text-sm text-muted mb-4">
        {beach.municipality} · Tenerife
      </p>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        {items.map((item) => (
          <div
            key={item.label}
            className="bg-sand rounded-lg p-3"
          >
            <p className="text-xs text-muted">
              {item.icon} {item.label}
            </p>

            <p className="font-semibold text-foreground mt-1">
              {item.value}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
