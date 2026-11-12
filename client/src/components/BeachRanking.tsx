import { useBeaches } from "../store/beaches";
import type { Beach } from "../types";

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

          <div className="flex-1 min-w-0">
            <h3 className="font-bold text-foreground text-lg">{beach.name}</h3>
            <p className="text-sm text-muted">{beach.municipality}</p>
            <p className="text-sm text-muted">{highlights(beach)}</p>
          </div>
        </article>
      ))}
    </div>
  );
}
