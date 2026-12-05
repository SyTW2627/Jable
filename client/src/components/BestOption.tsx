import { Check, ChevronRight, Navigation, Sun, Thermometer, TriangleAlert, Waves, Wind } from "lucide-react";
import { formatValue } from "../format";
import { scoreLabel } from "../labels";
import { Link } from "react-router";
import BeachPhoto from "./BeachPhoto";
import FavoriteButton from "./FavoriteButton";
import type { RankedBeach, Recommendation } from "../recommender";
import { useBeaches } from "../store/beaches";
import type { Conditions } from "../types";

// "13:05" en la hora de Canarias del navegador
function updatedAt(current: Conditions | null) {
  if (!current) return null;
  return new Date(current.fetchedAt).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" });
}

// Las condiciones en grande (oleaje, viento, agua y UV)
function Readings({ current }: { current: Conditions | null }) {
  const items = [
    { label: "Oleaje", Icon: Waves, value: formatValue(current?.waveHeight, 1), unit: "m" },
    { label: "Viento", Icon: Wind, value: formatValue(current?.windSpeed), unit: "km/h" },
    { label: "Agua", Icon: Thermometer, value: formatValue(current?.waterTemperature), unit: "°C" },
    { label: "UV", Icon: Sun, value: formatValue(current?.uvIndex), unit: "" },
  ];

  return (
    <dl className="grid grid-cols-2 gap-4 border-y border-line py-4 sm:grid-cols-4">
      {items.map(({ label, Icon, value, unit }) => (
        <div key={label}>
          <dt className="flex items-center gap-1.5 text-xs text-muted">
            <Icon aria-hidden="true" size={14} />
            {label}
          </dt>
          <dd className="mt-1 text-2xl font-bold text-foreground tabular-nums">
            {value}
            {value !== "–" && unit && <span className="ml-1 text-sm font-normal text-muted">{unit}</span>}
          </dd>
        </div>
      ))}
    </dl>
  );
}

// Por qué encaja (✓) y qué conviene tener en cuenta (⚠). También la usa la ficha.
export function RecommendationPills({ recommendation }: { recommendation: Recommendation }) {
  return (
    <ul className="flex flex-wrap gap-2 text-sm">
      {recommendation.reasons.map((reason) => (
        <li key={reason} className="flex items-center gap-1 rounded-full bg-sand px-3 py-1 text-foreground">
          <Check aria-hidden="true" className="text-primary" size={14} />
          {reason}
        </li>
      ))}
      {recommendation.warnings.map((warning) => (
        <li key={warning} className="flex items-center gap-1 rounded-full border border-danger/40 px-3 py-1 text-danger">
          <TriangleAlert aria-hidden="true" size={14} />
          {warning}
        </li>
      ))}
    </ul>
  );
}

// "Tu mejor opción": la primera del ranking, en grande y explicada
export default function BestOption({ ranked }: { ranked: RankedBeach }) {
  const { beach, recommendation } = ranked;
  const select = useBeaches((s) => s.select);
  const hover = useBeaches((s) => s.hover);
  const time = updatedAt(beach.current);
  const directions = `https://www.google.com/maps/dir/?api=1&destination=${beach.latitude},${beach.longitude}`;

  return (
    <section aria-labelledby="mejor-opcion">
      <div className="mb-3 flex items-baseline gap-3">
        <h2 className="font-serif text-2xl text-foreground" id="mejor-opcion">Tu mejor opción</h2>
        {time && <span className="text-xs text-muted">Actualizado a las {time}</span>}
      </div>

      <article
        className="cursor-pointer space-y-5 overflow-hidden rounded-jable bg-surface p-6 shadow-jable-card"
        onClick={() => select(beach.slug)}
        onMouseEnter={() => hover(beach.slug)}
        onMouseLeave={() => hover(null)}
      >
        {/* Foto a sangre: los márgenes negativos anulan el padding de la tarjeta */}
        <BeachPhoto beach={beach} className="-mx-6 -mt-6 aspect-[16/7]" />

        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h3 className="font-serif text-3xl text-foreground md:text-4xl">{beach.name}</h3>
            <p className="mt-1 text-sm text-muted">{beach.municipality}</p>
          </div>
          <div className="flex shrink-0 items-center gap-3 text-right">
            <p className="text-sm leading-tight">
              <span className="block font-bold text-primary">{scoreLabel(recommendation.score)}</span>
              <span className="text-xs text-muted">para lo que buscas</span>
            </p>
            <span className="font-mono text-5xl text-primary" title="Puntuación de 0 a 100">
              {recommendation.score}
            </span>
          </div>
        </div>

        <RecommendationPills recommendation={recommendation} />

        <Readings current={beach.current} />

        <div className="flex flex-wrap gap-3">
          <Link
            className="flex items-center gap-1 rounded-full bg-primary px-5 py-2.5 font-bold text-white transition hover:bg-primary-dark"
            to={`/playas/${beach.slug}`}
          >
            Ver playa
            <ChevronRight aria-hidden="true" size={18} />
          </Link>
          <a
            className="flex items-center gap-2 rounded-full border border-line bg-surface px-5 py-2.5 font-bold text-foreground transition hover:bg-sand"
            href={directions}
            rel="noopener noreferrer"
            target="_blank"
          >
            <Navigation aria-hidden="true" size={16} />
            Cómo llegar
          </a>
          <FavoriteButton slug={beach.slug} />
        </div>
      </article>
    </section>
  );
}
