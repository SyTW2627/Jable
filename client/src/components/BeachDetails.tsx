import { ChevronRight } from "lucide-react";
import { Link } from "react-router";
import { beachFeatures } from "../labels";
import { useBeaches } from "../store/beaches";

export default function BeachDetails() {
  const beach = useBeaches((s) => s.selected);

  if (!beach) {
    return (
      <div className="bg-surface rounded-jable shadow-jable-card p-5 text-muted">
        Selecciona una playa en el listado o en el mapa para ver sus detalles.
      </div>
    );
  }

  return (
    <div className="bg-surface rounded-jable shadow-jable-card p-5">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-foreground mb-1">
            {beach.name}
          </h2>
          <p className="text-sm text-muted">
            {beach.municipality} · Tenerife
          </p>
        </div>
        <Link className="flex shrink-0 items-center gap-1 text-sm font-bold text-primary hover:underline" to={`/playas/${beach.slug}`}>
          Ver ficha completa
          <ChevronRight aria-hidden="true" size={16} />
        </Link>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        {beachFeatures(beach).map((item) => (
          <div
            key={item.label}
            className="bg-sand rounded-lg p-3"
          >
            <p className="flex items-center gap-1.5 text-xs text-muted">
              <item.Icon aria-hidden="true" size={14} />
              {item.label}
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
