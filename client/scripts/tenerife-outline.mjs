// Genera src/tenerife-outline.ts con la silueta de Tenerife para la bienvenida.
// Se ejecuta una sola vez (el resultado se sube al repo): node scripts/tenerife-outline.mjs
//
// 1. Pide a Overpass la relación de OpenStreetMap de la isla (sus tramos de costa).
// 2. Une los tramos en un contorno cerrado.
// 3. Lo simplifica con Douglas-Peucker (de ~23 000 puntos a unos cientos).
// 4. Lo proyecta a un viewBox SVG y guarda también la proyección, para pintar las playas encima.
// Datos: © OpenStreetMap contributors (ODbL).
import { writeFileSync } from "node:fs";

const QUERY = '[out:json][timeout:60];relation["place"="island"]["name"="Tenerife"];out geom;';
const TOLERANCE_KM = 0.25; // detalle de la silueta: menos = más puntos
const WIDTH = 600;         // ancho del viewBox
const PADDING = 10;

const response = await fetch("https://overpass-api.de/api/interpreter", {
  method: "POST",
  headers: { "User-Agent": "JableOutline/0.1 (university project)" },
  body: new URLSearchParams({ data: QUERY }),
});
if (!response.ok) throw new Error(`Overpass respondió ${response.status}`);
const island = (await response.json()).elements[0];

// Tramos de costa: listas de [lon, lat]
const ways = island.members
  .filter((m) => m.type === "way" && m.role === "outer")
  .map((m) => m.geometry.map((p) => [p.lon, p.lat]));

// Une los tramos por sus extremos hasta cerrar el contorno
const same = (a, b) => a[0] === b[0] && a[1] === b[1];
const ring = ways.shift();
while (ways.length) {
  const end = ring[ring.length - 1];
  const i = ways.findIndex((w) => same(w[0], end) || same(w[w.length - 1], end));
  if (i === -1) break; // tramo suelto (islote): se ignora
  const [way] = ways.splice(i, 1);
  ring.push(...(same(way[0], end) ? way : way.reverse()).slice(1));
}

// Proyección equirrectangular: a esta escala (una isla) es suficiente
const lons = ring.map((p) => p[0]);
const lats = ring.map((p) => p[1]);
const bounds = { minLon: Math.min(...lons), maxLon: Math.max(...lons), minLat: Math.min(...lats), maxLat: Math.max(...lats) };
const cosLat = Math.cos((((bounds.minLat + bounds.maxLat) / 2) * Math.PI) / 180);
const scale = (WIDTH - 2 * PADDING) / ((bounds.maxLon - bounds.minLon) * cosLat);
const height = Math.round((bounds.maxLat - bounds.minLat) * scale + 2 * PADDING);
const project = ([lon, lat]) => [
  PADDING + (lon - bounds.minLon) * cosLat * scale,
  PADDING + (bounds.maxLat - lat) * scale,
];

// Douglas-Peucker sobre los puntos ya proyectados
const toleranceUnits = (TOLERANCE_KM / 111) * scale;
function distanceToSegment(p, a, b) {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const length2 = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / length2));
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
}
function simplify(points) {
  let [maxDistance, index] = [0, 0];
  for (let i = 1; i < points.length - 1; i++) {
    const d = distanceToSegment(points[i], points[0], points[points.length - 1]);
    if (d > maxDistance) [maxDistance, index] = [d, i];
  }
  if (maxDistance <= toleranceUnits) return [points[0], points[points.length - 1]];
  return [...simplify(points.slice(0, index + 1)).slice(0, -1), ...simplify(points.slice(index))];
}

const outline = simplify(ring.map(project));
const path = "M" + outline.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join("L") + "Z";

writeFileSync(
  new URL("../src/tenerife-outline.ts", import.meta.url),
  `// Generado con scripts/tenerife-outline.mjs a partir de OpenStreetMap (© OpenStreetMap contributors, ODbL).
// No editar a mano: volver a ejecutar el script.

export const TENERIFE_VIEWBOX = "0 0 ${WIDTH} ${height}";
export const TENERIFE_PATH = "${path}";

// Pasa una coordenada a la posición en el viewBox (misma proyección que la silueta)
export function projectToOutline(latitude: number, longitude: number): [number, number] {
  const scale = ${scale.toFixed(4)};
  return [
    ${PADDING} + (longitude - ${bounds.minLon}) * ${cosLat.toFixed(6)} * scale,
    ${PADDING} + (${bounds.maxLat} - latitude) * scale,
  ];
}
`,
);
console.log(`Silueta: ${ring.length} puntos → ${outline.length}; viewBox 0 0 ${WIDTH} ${height}`);
