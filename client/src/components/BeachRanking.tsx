import { Thermometer, Waves, Wind } from "lucide-react";
import { formatValue } from "../format";
import { useBeaches } from "../store/beaches";
import type { Beach, Conditions } from "../types";

// Color del recuadro según la puntuación (sin puntuación hasta tener el recomendador)
function scoreColor(score: number | null) {
  if (score === null) return "bg-muted";
  if (score >= 75) return "bg-success";
  if (score >= 50) return "bg-warning";
  return "bg-danger";
}

// Características destacadas de la playa, para la línea bajo el nombre
function highlights(beach: Beach) {
  const tags = [
    beach.blueFlag && "Bandera azul",
    beach.hasLifeguard && "Socorrista",
    beach.calmWater && "Agua tranquila",
    beach.surfSpot && "Surf",
    beach.isAccessible && "Accesible",
    beach.nudism && "Nudista",
    beach.hasBeachBar && "Chiringuito",
  ].filter(Boolean);
  return tags.slice(0, 3).join(" · ");
}

// Oleaje, viento y agua de esta hora ("–" si aún no hay datos)
function ConditionsSummary({ current }: { current: Conditions | null }) {
  const items = [
    { label: "Oleaje", Icon: Waves, value: formatValue(current?.waveHeight, 1), unit: "m" },
    { label: "Viento", Icon: Wind, value: formatValue(current?.windSpeed), unit: "km/h" },
    { label: "Agua", Icon: Thermometer, value: formatValue(current?.waterTemperature), unit: "°C" },
  ];

  return (
    <dl className="flex shrink-0 gap-4 text-sm">
      {items.map(({ label, Icon, value, unit }) => (
        <div key={label} className="flex items-center gap-1.5" title={label}>
          <dt>
            <Icon aria-hidden="true" className="text-muted" size={16} />
            <span className="sr-only">{label}</span>
          </dt>
          <dd className="font-bold text-foreground tabular-nums">
            {value}
            {value !== "–" && <span className="ml-0.5 text-xs font-normal text-muted">{unit}</span>}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export default function BeachRanking() {
  const beaches = useBeaches((s) => s.beaches);
  const selected = useBeaches((s) => s.selected);
  const loading = useBeaches((s) => s.loading);
  const error = useBeaches((s) => s.error);
  const select = useBeaches((s) => s.select);
  const hover = useBeaches((s) => s.hover);

  const score = null; // llegará con el recomendador

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-2xl font-bold text-foreground font-serif">
          Ranking en Tenerife
        </h2>
        <p className="text-sm text-muted">
          Las mejores opciones según las condiciones actuales
        </p>
      </div>

      {loading && <p className="text-muted">Cargando playas…</p>}
      {error && <p className="text-danger">{error}</p>}

      {beaches.map((beach) => (
        <article
          key={beach.slug}
          onClick={() => select(beach.slug)}
          onMouseEnter={() => hover(beach.slug)}
          onMouseLeave={() => hover(null)}
          className={`bg-surface rounded-jable p-4 shadow-jable-card flex items-center gap-4 hover:shadow-md transition cursor-pointer ${
            beach.slug === selected?.slug ? "ring-2 ring-primary" : ""
          }`}
        >
          <div
            className={`${scoreColor(score)} text-white text-xl font-bold w-16 h-16 rounded-2xl flex items-center justify-center shrink-0`}
          >
            {score ?? "–"}
          </div>

          {/* En móvil, las condiciones van debajo del nombre; desde sm, a la derecha */}
          <div className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <h3 className="font-bold text-foreground text-lg">{beach.name}</h3>
              <p className="text-sm text-muted">{beach.municipality}</p>
              <p className="text-sm text-muted">{highlights(beach)}</p>
            </div>
            <ConditionsSummary current={beach.current} />
          </div>
        </article>
      ))}
    </div>
  );
}
