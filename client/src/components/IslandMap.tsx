import { projectToOutline, TENERIFE_PATH, TENERIFE_VIEWBOX } from "../tenerife-outline";
import type { Beach } from "../types";

// Cumbre del Teide, para dibujar sus curvas de nivel como en el mockup
const [teideX, teideY] = projectToOutline(28.2724, -16.6425);

// Silueta de Tenerife (OpenStreetMap) con las playas como puntos en su posición real
export default function IslandMap({ beaches }: { beaches: Beach[] }) {
  return (
    <svg aria-label="Mapa de Tenerife con las playas" className="h-auto w-full text-white" role="img" viewBox={TENERIFE_VIEWBOX}>
      {/* Contornos que se van alejando de la costa (el mismo trazo, más grueso y más tenue) */}
      {[28, 18, 10].map((width, i) => (
        <path key={width} d={TENERIFE_PATH} fill="none" stroke="currentColor" strokeLinejoin="round" strokeOpacity={0.05 + i * 0.04} strokeWidth={width} />
      ))}
      <path d={TENERIFE_PATH} fill="currentColor" fillOpacity={0.06} stroke="currentColor" strokeLinejoin="round" strokeWidth={2} />

      {/* Curvas de nivel del Teide */}
      {[14, 30, 48].map((r) => (
        <ellipse key={r} cx={teideX} cy={teideY} fill="none" rx={r * 1.3} ry={r} stroke="currentColor" strokeOpacity={0.15} />
      ))}

      {beaches.map((beach) => {
        const [x, y] = projectToOutline(beach.latitude, beach.longitude);
        return (
          <circle key={beach.slug} cx={x} cy={y} fill="currentColor" r={5}>
            <title>{beach.name}</title>
          </circle>
        );
      })}
    </svg>
  );
}
