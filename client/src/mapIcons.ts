// Iconos de los marcadores del mapa según lo adecuada que es cada playa (estilos .marcador--* en index.css)
import L from "leaflet";

export type MarkerCategory = "ideal" | "good" | "fair" | "out";

// Mismos cortes que las etiquetas de puntuación ("Ideal hoy", "Buena opción", "Regular").
// null = la playa no está en el ranking porque no cumple un imprescindible.
export function markerCategory(score: number | null): MarkerCategory {
  if (score === null) return "out";
  if (score >= 75) return "ideal";
  if (score >= 50) return "good";
  return "fair";
}

export const NUMBERED = 5; // las 5 primeras del ranking llevan su número

const icons = new Map<string, L.DivIcon>();

// Icono de un marcador: categoría, puesto en el ranking (null = fuera) y si está seleccionado.
// Se guardan en un Map para no crear un icono nuevo en cada render: si el objeto cambia,
// react-leaflet vuelve a pintar el marcador.
export function markerIcon(category: MarkerCategory, rank: number | null, active: boolean): L.DivIcon {
  const numbered = rank !== null && rank <= NUMBERED;
  const key = `${category}-${numbered ? rank : ""}-${active}`;

  let icon = icons.get(key);
  if (!icon) {
    const size = numbered ? 24 : 14;
    icon = L.divIcon({
      className: ["marcador", `marcador--${category}`, active && "marcador--activo"].filter(Boolean).join(" "),
      html: numbered ? String(rank) : "",
      iconSize: [size, size],
    });
    icons.set(key, icon);
  }
  return icon;
}
