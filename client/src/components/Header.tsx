import { Accessibility, Baby, Droplet, LogOut, Settings, Waves, X, type LucideIcon } from "lucide-react";
import { Link } from "react-router";
import type { AuthUser } from "../auth";
import { initials } from "../labels";
import { plans, type PlanId } from "../plans";
import WavesBackground from "./WavesBackground";
import { useCurrentPreferences, usePreferences } from "../store/preferences";

interface HeaderProps {
  user: AuthUser | null;
  onSignIn: () => void;
  onSignUp: () => void;
  onSignOut: () => void;
  compact?: boolean; // solo la barra superior (ficha de playa)
}

// Icono de cada plan (los planes en sí están en plans.ts)
const planIcons: Record<PlanId, LucideIcon> = {
  calm: Droplet,
  surf: Waves,
  kids: Baby,
  accessible: Accessibility,
};

// "sábado, 21 de noviembre" (la mayúscula inicial la pone CSS con first-letter)
function today() {
  return new Date().toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long" });
}


export default function Header({ user, onSignIn, onSignUp, onSignOut, compact = false }: HeaderProps) {
  const selectedPlans = useCurrentPreferences().plans;
  const togglePlan = usePreferences((s) => s.togglePlan);

  return (
    // relative + overflow-hidden: el fondo de olas se coloca detrás y no se sale de la cabecera
    <header className="relative overflow-hidden bg-jable-gradient text-white">
      <WavesBackground />
      {/* Barra superior: marca (vuelve al inicio) y sesión */}
      {/* relative: así el contenido queda por encima de las olas */}
      <nav className="relative mx-auto flex max-w-[1400px] items-center justify-between gap-4 px-5 py-4 md:px-10">
        <Link className="text-lg font-bold tracking-[0.3em] text-ocean" to="/">JABLE</Link>

        {user ? (
          <div className="flex items-center gap-3 text-sm">
            {/* Solo los administradores ven el panel */}
            {user.role === "ADMIN" && (
              <Link className="flex items-center gap-1.5 rounded-full px-3 py-1.5 font-medium transition hover:bg-white/10" to="/admin">
                <Settings aria-hidden="true" size={16} />
                {/* En móvil solo el icono (el texto lo sigue leyendo el lector de pantalla) */}
                <span className="sr-only sm:not-sr-only">Administrar</span>
              </Link>
            )}
            {/* Avatar y nombre: llevan al perfil */}
            <Link aria-label="Mi perfil" className="flex items-center gap-2 rounded-full py-1 pl-1 pr-3 transition hover:bg-white/10" to="/perfil">
              <span aria-hidden="true" className="grid size-8 place-items-center rounded-full bg-ocean text-xs font-bold text-primary-dark">
                {initials(user.name)}
              </span>
              <span className="hidden text-ocean sm:inline">Hola, {user.name}</span>
            </Link>
            <button
              className="flex items-center gap-1.5 rounded-full border border-white/30 px-3 py-1.5 font-medium transition hover:bg-white/10"
              onClick={onSignOut}
              type="button"
            >
              <LogOut aria-hidden="true" size={16} />
              Cerrar sesión
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-2 text-sm">
            <button className="rounded-full px-3 py-1.5 font-medium transition hover:bg-white/10" onClick={onSignIn} type="button">
              Iniciar sesión
            </button>
            <button className="rounded-full bg-surface px-4 py-1.5 font-bold text-primary transition hover:bg-ocean" onClick={onSignUp} type="button">
              Crear cuenta
            </button>
          </div>
        )}
      </nav>

      {/* Titular, fecha y planes (no en la ficha, que tiene su propio título) */}
      {!compact && (
        <div className="relative mx-auto max-w-[1400px] px-5 pb-7 pt-3 md:px-10">
          <h1 className="font-serif text-4xl md:text-5xl">¿A qué playa voy hoy?</h1>
          <p className="mt-2 text-white/80 first-letter:uppercase">{today()}</p>

          <div className="mt-5 flex flex-wrap gap-2">
            {plans.map(({ id, label, description }) => {
              const Icon = planIcons[id];
              const active = selectedPlans.includes(id);
              return (
                <button
                  key={id}
                  aria-pressed={active}
                  className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-medium transition ${
                    active
                      ? "border-surface bg-surface text-primary-dark hover:bg-ocean"
                      : "border-white/25 hover:bg-white/10"
                  }`}
                  onClick={() => togglePlan(id)}
                  title={description}
                  type="button"
                >
                  <Icon aria-hidden="true" size={16} />
                  {label}
                  {active && <X aria-hidden="true" size={14} />}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </header>
  );
}
