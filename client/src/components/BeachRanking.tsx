import { Thermometer, TriangleAlert, Waves, Wind } from "lucide-react";
import { formatValue } from "../format";
import BestOption from "./BestOption";
import { preferencesFromPlans } from "../plans";
import { rankBeaches, type Recommendation } from "../recommender";
import { useBeaches } from "../store/beaches";
import { usePreferences } from "../store/preferences";
import type { Conditions } from "../types";

// Color del recuadro según la puntuación
function scoreColor(score: number) {
  if (score >= 75) return "bg-success";
  if (score >= 50) return "bg-warning";
  return "bg-danger";
}

// Línea bajo el nombre: el primer aviso si lo hay; si no, los dos primeros motivos
function Summary({ recommendation }: { recommendation: Recommendation }) {
  const [warning] = recommendation.warnings;
  if (warning) {
    return (
      <p className="flex items-center gap-1 text-sm text-danger">
        <TriangleAlert aria-hidden="true" className="shrink-0" size={14} />
        {warning}
      </p>
    );
  }
  return <p className="text-sm text-muted">{recommendation.reasons.slice(0, 2).join(" · ")}</p>;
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

  // Se recalcula al cambiar los planes elegidos en la cabecera
  const selectedPlans = usePreferences((s) => s.plans);
  const selectedExtras = usePreferences((s) => s.extras);
  const ranked = rankBeaches(beaches, preferencesFromPlans(selectedPlans, selectedExtras));

  const [best, ...others] = ranked;

  return (
    <div className="space-y-4">
      {loading && <p className="text-muted">Cargando playas…</p>}
      {error && <p className="text-danger">{error}</p>}
      {beaches.length > 0 && ranked.length === 0 && (
        <p className="text-muted">Ninguna playa cumple lo que buscas. Prueba a quitar algún plan.</p>
      )}

      {best && <BestOption ranked={best} />}

      {others.length > 0 && (
        <div className="flex items-baseline gap-3 pt-4">
          <h2 className="font-serif text-2xl text-foreground">Otras buenas opciones</h2>
          <span className="text-xs text-muted">{ranked.length} playas encajan</span>
        </div>
      )}

      {others.map(({ beach, recommendation }) => (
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
            className={`${scoreColor(recommendation.score)} text-white text-xl font-bold font-mono w-16 h-16 rounded-2xl flex items-center justify-center shrink-0`}
            title="Puntuación de 0 a 100"
          >
            {recommendation.score}
          </div>

          {/* En móvil, las condiciones van debajo del nombre; desde sm, a la derecha */}
          <div className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <h3 className="font-bold text-foreground text-lg">{beach.name}</h3>
              <p className="text-sm text-muted">{beach.municipality}</p>
              <Summary recommendation={recommendation} />
            </div>
            <ConditionsSummary current={beach.current} />
          </div>
        </article>
      ))}
    </div>
  );
}
