import { useEffect, useState } from "react";
import {
  Accessibility, Baby, Check, ChevronLeft, ChevronRight, CupSoda, Dog, Droplet, Flag, LifeBuoy, Lock, SquareParking, Sun,
  Waves, Wind,
  type LucideIcon,
} from "lucide-react";
import IslandMap from "../components/IslandMap";
import WavesBackground from "../components/WavesBackground";
import { formatValue } from "../format";
import { featureOptions, plans, type FeatureField, type PlanId } from "../plans";
import { useBeaches } from "../store/beaches";
import { usePreferences } from "../store/preferences";
import type { Beach } from "../types";

const planIcons: Record<PlanId, LucideIcon> = { calm: Droplet, surf: Waves, kids: Baby, accessible: Accessibility };
const featureIcons: Record<FeatureField, LucideIcon> = {
  needsLifeguard: LifeBuoy, needsAccessible: Accessibility, needsParking: SquareParking, needsDogs: Dog,
  wantsBlueFlag: Flag, wantsBeachBar: CupSoda, wantsNudism: Sun,
};

const STEPS = 2;

// "Ahora en Tenerife: viento medio de 9 km/h y olas de 0,4 a 1,8 m" (con los datos de esta hora)
function seaSummary(beaches: Beach[]) {
  const winds = beaches.map((b) => b.current?.windSpeed).filter((v): v is number => v != null);
  const waves = beaches.map((b) => b.current?.waveHeight).filter((v): v is number => v != null);
  if (winds.length === 0 || waves.length === 0) return null;
  const meanWind = winds.reduce((sum, v) => sum + v, 0) / winds.length;
  return `Ahora en Tenerife: viento medio de ${formatValue(meanWind)} km/h y olas de ${formatValue(Math.min(...waves), 1)} a ${formatValue(Math.max(...waves), 1)} m`;
}

interface OptionProps {
  label: string;
  description: string;
  Icon: LucideIcon;
  selected: boolean;
  onToggle: () => void;
}

// Tarjeta de un plan o un imprescindible (se marca y desmarca)
function Option({ label, description, Icon, selected, onToggle }: OptionProps) {
  return (
    <button
      aria-pressed={selected}
      className={`flex items-center gap-3 rounded-2xl border p-4 text-left transition ${
        selected ? "border-surface bg-surface text-foreground" : "border-white/20 bg-white/5 hover:bg-white/10"
      }`}
      onClick={onToggle}
      type="button"
    >
      <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${selected ? "bg-primary text-white" : "bg-white/10"}`}>
        <Icon aria-hidden="true" size={20} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-bold">{label}</span>
        <span className={`block text-sm ${selected ? "text-muted" : "text-white/70"}`}>{description}</span>
      </span>
      {selected && (
        <span className="grid size-6 shrink-0 place-items-center rounded-full bg-primary text-white">
          <Check aria-hidden="true" size={14} />
        </span>
      )}
    </button>
  );
}

// Bienvenida de la primera visita: planes y, después, imprescindibles.
// Lo elegido se guarda en el navegador (store de preferencias) y la app funciona sin cuenta.
export default function Welcome() {
  const [step, setStep] = useState(1);
  const beaches = useBeaches((s) => s.beaches);
  const fetchBeaches = useBeaches((s) => s.fetchBeaches);
  // La bienvenida solo sale sin sesión: trabaja con las preferencias del navegador
  const guest = usePreferences((s) => s.guest);
  const { togglePlan, toggleField, clearPlans, finishOnboarding } = usePreferences.getState();

  // Las playas se piden ya aquí para pintarlas en la silueta
  useEffect(() => {
    if (beaches.length === 0) void fetchBeaches();
  }, [beaches.length, fetchBeaches]);

  const summary = seaSummary(beaches);

  return (
    <div className="relative min-h-screen overflow-hidden bg-jable-gradient text-white">
      <WavesBackground />

      <main className="relative mx-auto grid max-w-[1400px] items-center gap-10 px-5 py-10 md:px-10 lg:min-h-screen lg:grid-cols-2">
        <div>
          <span className="text-lg font-bold tracking-[0.3em] text-ocean">JABLE</span>

          {/* Progreso: una barra por paso */}
          <div className="mt-10 flex items-center gap-3 text-sm text-white/70">
            <div className="flex gap-1.5">
              {Array.from({ length: STEPS }, (_, i) => (
                <span key={i} className={`h-1 w-8 rounded-full ${i < step ? "bg-white" : "bg-white/25"}`} />
              ))}
            </div>
            Paso {step} de {STEPS}
          </div>

          <h1 className="mt-4 font-serif text-4xl md:text-6xl">
            {step === 1 ? "¿Qué plan tienes hoy?" : "¿Algo imprescindible?"}
          </h1>
          <p className="mt-3 max-w-lg text-lg text-white/80">
            {step === 1
              ? "Elige uno o varios. Con eso ordenamos las playas según el mar de hoy."
              : "Socorrista, acceso, aparcamiento y perros dejan fuera las playas que no los tienen. Lo demás sube en el ranking a las que lo tienen."}
          </p>

          <div className="mt-8 grid gap-3 sm:grid-cols-2">
            {step === 1
              ? plans.map((plan) => (
                  <Option
                    key={plan.id}
                    Icon={planIcons[plan.id]}
                    description={plan.description}
                    label={plan.label}
                    onToggle={() => togglePlan(plan.id)}
                    selected={guest.plans.includes(plan.id)}
                  />
                ))
              : featureOptions.map((option) => (
                  <Option
                    key={option.field}
                    Icon={featureIcons[option.field]}
                    description={option.description}
                    label={option.label}
                    onToggle={() => toggleField(option.field)}
                    selected={guest[option.field]}
                  />
                ))}
          </div>

          <div className="mt-8 flex flex-wrap gap-3">
            {step === 1 ? (
              <>
                <button className="flex items-center gap-1 rounded-full bg-surface px-6 py-3 font-bold text-primary-dark transition hover:bg-ocean" onClick={() => setStep(2)} type="button">
                  Siguiente
                  <ChevronRight aria-hidden="true" size={18} />
                </button>
                <button
                  className="rounded-full border border-white/40 px-6 py-3 font-bold transition hover:bg-white/10"
                  onClick={() => {
                    clearPlans();
                    finishOnboarding();
                  }}
                  type="button"
                >
                  Ver todas sin filtrar
                </button>
              </>
            ) : (
              <>
                <button className="flex items-center gap-1 rounded-full bg-surface px-6 py-3 font-bold text-primary-dark transition hover:bg-ocean" onClick={finishOnboarding} type="button">
                  Ver mis playas
                  <ChevronRight aria-hidden="true" size={18} />
                </button>
                <button className="flex items-center gap-1 rounded-full border border-white/40 px-6 py-3 font-bold transition hover:bg-white/10" onClick={() => setStep(1)} type="button">
                  <ChevronLeft aria-hidden="true" size={18} />
                  Atrás
                </button>
              </>
            )}
          </div>

          <p className="mt-6 flex items-center gap-2 text-sm text-white/70">
            <Lock aria-hidden="true" size={14} />
            Sin registrarte. Lo guardamos en este navegador y puedes cambiarlo cuando quieras.
          </p>
        </div>

        <div className="hidden lg:block">
          <IslandMap beaches={beaches} />
          {summary && (
            <p className="ml-auto mt-6 flex w-fit items-center gap-2 rounded-xl bg-primary-darkest/60 px-4 py-2.5 text-sm">
              <Wind aria-hidden="true" size={16} />
              {summary}
            </p>
          )}
        </div>
      </main>
    </div>
  );
}
