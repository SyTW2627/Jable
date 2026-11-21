import { ArrowDown } from "lucide-react";
import { formatValue } from "../format";
import { localTime } from "../forecast";
import type { Conditions } from "../types";

// Curva de oleaje del día (el elemento distintivo del diseño): SVG hecho a mano, sin librerías.
// Eje X: horas de 6 a 21 (hora de Canarias). Eje Y: altura de ola.
const FIRST_HOUR = 6;
const LAST_HOUR = 21;
const W = 1000;
const H = 240;
const PAD = { top: 34, right: 12, bottom: 30, left: 44 };
const LABEL_HOURS = [6, 9, 12, 15, 18, 21];

interface WaveChartProps {
  hours: Conditions[]; // horas de hoy
  now: Date;
  window: { from: number; to: number } | null; // mejor franja para esta persona
}

const pad2 = (n: number) => String(n).padStart(2, "0");

export default function WaveChart({ hours, now, window }: WaveChartProps) {
  const points = hours
    .map((h) => ({ hour: localTime(h.time).hour, wave: h.waveHeight }))
    .filter((p): p is { hour: number; wave: number } => p.wave !== null && p.hour >= FIRST_HOUR && p.hour <= LAST_HOUR)
    .sort((a, b) => a.hour - b.hour);

  if (points.length < 2) {
    return <p className="text-muted">Sin datos de oleaje para hoy.</p>;
  }

  // Escala: el máximo redondeado hacia arriba a medio metro (al menos 1 m)
  const maxWave = Math.max(1, Math.ceil(Math.max(...points.map((p) => p.wave)) * 2) / 2);
  const x = (hour: number) => PAD.left + ((hour - FIRST_HOUR) / (LAST_HOUR - FIRST_HOUR)) * (W - PAD.left - PAD.right);
  const y = (wave: number) => PAD.top + (1 - wave / maxWave) * (H - PAD.top - PAD.bottom);
  const baseline = y(0);

  const line = points.map((p, i) => `${i === 0 ? "M" : "L"}${x(p.hour).toFixed(1)} ${y(p.wave).toFixed(1)}`).join("");
  const area = `${line}L${x(points.at(-1)!.hour)} ${baseline}L${x(points[0]!.hour)} ${baseline}Z`;
  const gridLines = Array.from({ length: maxWave * 2 }, (_, i) => (i + 1) / 2);

  // "Ahora": hora con minutos (13:30 → 13,5) y su altura interpolada entre las dos horas vecinas
  const local = localTime(now);
  const nowHour = local.hour + now.getMinutes() / 60;
  const before = [...points].reverse().find((p) => p.hour <= nowHour);
  const after = points.find((p) => p.hour > nowHour);
  const nowWave = before && after
    ? before.wave + (after.wave - before.wave) * (nowHour - before.hour) / (after.hour - before.hour)
    : before?.wave;
  const showNow = nowHour >= FIRST_HOUR && nowHour <= LAST_HOUR && nowWave !== undefined;

  // Viento cada 3 horas, bajo la curva
  const winds = LABEL_HOURS.map((hour) => {
    const h = hours.find((c) => localTime(c.time).hour === hour);
    return { hour, speed: h?.windSpeed ?? null, direction: h?.windDirection ?? null };
  });

  const minWave = Math.min(...points.map((p) => p.wave));
  const maxSeen = Math.max(...points.map((p) => p.wave));

  return (
    <div>
      <svg
        aria-label={`Altura de ola de hoy, entre ${formatValue(minWave, 1)} y ${formatValue(maxSeen, 1)} m`}
        className="h-auto w-full"
        role="img"
        viewBox={`0 0 ${W} ${H}`}
      >
        {window && (
          <g>
            <rect className="fill-ocean/35" height={baseline - PAD.top + 8} width={x(Math.min(window.to, LAST_HOUR)) - x(window.from)} x={x(window.from)} y={PAD.top - 8} />
            <text className="fill-primary-dark text-[13px] font-bold" textAnchor="middle" x={(x(window.from) + x(Math.min(window.to, LAST_HOUR))) / 2} y={PAD.top + 10}>
              Mejor franja para ti
            </text>
          </g>
        )}

        {gridLines.map((m) => (
          <g key={m}>
            <line className="stroke-line" x1={PAD.left} x2={W - PAD.right} y1={y(m)} y2={y(m)} />
            <text className="fill-muted text-[12px]" x={0} y={y(m) + 4}>{formatValue(m, 1)} m</text>
          </g>
        ))}

        <path className="fill-ocean/40" d={area} />
        <path className="fill-none stroke-primary" d={line} strokeLinejoin="round" strokeWidth={3} />
        <line className="stroke-foreground/30" x1={PAD.left} x2={W - PAD.right} y1={baseline} y2={baseline} />

        {LABEL_HOURS.map((hour) => (
          // La primera y la última se alinean al borde para que no se corten
          <text
            key={hour}
            className="fill-muted font-mono text-[12px]"
            textAnchor={hour === FIRST_HOUR ? "start" : hour === LAST_HOUR ? "end" : "middle"}
            x={x(hour)}
            y={H - 8}
          >
            {pad2(hour)}:00
          </text>
        ))}

        {showNow && (
          <g>
            <line className="stroke-coral" strokeWidth={2} x1={x(nowHour)} x2={x(nowHour)} y1={PAD.top - 12} y2={baseline} />
            <circle className="fill-surface stroke-coral" cx={x(nowHour)} cy={y(nowWave)} r={6} strokeWidth={3} />
            <rect className="fill-coral" height={22} rx={11} width={110} x={x(nowHour) - 55} y={2} />
            <text className="fill-white text-[13px] font-bold" textAnchor="middle" x={x(nowHour)} y={18}>
              Ahora {formatValue(nowWave, 1)} m
            </text>
          </g>
        )}
      </svg>

      {/* Viento cada 3 horas: la flecha apunta hacia donde sopla */}
      <ul className="mt-3 grid grid-cols-6 text-sm">
        {winds.map(({ hour, speed, direction }) => (
          <li key={hour} className="flex items-center justify-center gap-1.5">
            <span className="font-mono text-xs text-muted">{pad2(hour)}</span>
            {direction !== null && (
              <ArrowDown aria-hidden="true" className="text-primary" size={14} style={{ transform: `rotate(${direction}deg)` }} />
            )}
            <span className="font-bold text-foreground">{formatValue(speed)}</span>
            <span className="text-xs text-muted">km/h</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
