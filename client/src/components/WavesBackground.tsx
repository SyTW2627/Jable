// Fondo de olas (zonas petróleo): líneas de contorno hechas con senos que se desplazan
// despacio en horizontal (animación .olas en index.css; quieta con prefers-reduced-motion).
const LINES = 16;
const WIDTH = 1600; // más ancho que el viewBox (1200) para que al moverse no se vea el final
const HEIGHT = 900;

// Cada línea con su altura, amplitud, longitud de onda y desfase: así no son todas iguales
function wavePath(i: number) {
  const baseY = ((i + 0.5) * HEIGHT) / LINES;
  const amplitude = 6 + (i % 4) * 3;
  const wavelength = 300 + (i % 5) * 60;
  const phase = i * 0.9;
  let d = `M0 ${baseY.toFixed(1)}`;
  for (let x = 20; x <= WIDTH; x += 20) {
    d += `L${x} ${(baseY + amplitude * Math.sin((2 * Math.PI * x) / wavelength + phase)).toFixed(1)}`;
  }
  return d;
}

// Se calculan una vez al cargar el módulo, no en cada render
const paths = Array.from({ length: LINES }, (_, i) => wavePath(i));

export default function WavesBackground() {
  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full text-white"
      // slice: escala sin deformar y recorta lo que sobra (en una cabecera baja se ven solo una o dos ondas)
      preserveAspectRatio="xMidYMid slice"
      viewBox={`0 0 1200 ${HEIGHT}`}
    >
      <g className="olas">
        {paths.map((d) => (
          <path key={d} d={d} fill="none" stroke="currentColor" strokeOpacity={0.08} strokeWidth={1.2} vectorEffect="non-scaling-stroke" />
        ))}
      </g>
    </svg>
  );
}
