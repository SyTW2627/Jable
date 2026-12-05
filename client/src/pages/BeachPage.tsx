import { useEffect, useState } from "react";
import { ChevronLeft, Cloud, Megaphone, Navigation, Sun, Thermometer, Waves, Wind, type LucideIcon } from "lucide-react";
import { Link, useParams } from "react-router";
import type { AuthUser } from "../auth";
import BeachPhoto from "../components/BeachPhoto";
import BeachReports from "../components/BeachReports";
import FavoriteButton from "../components/FavoriteButton";
import { RecommendationPills } from "../components/BestOption";
import Header from "../components/Header";
import ReportDialog from "../components/ReportDialog";
import WaveChart from "../components/WaveChart";
import { formatValue } from "../format";
import { bestWindow, compass, currentHour, hoursOfDay, localTime, nextDays, uvLevel } from "../forecast";
import { beachFeatures, scoreLabel } from "../labels";
import { plans } from "../plans";
import { score } from "../recommender";
import { fetchConditions, useBeaches } from "../store/beaches";
import { useCurrentPreferences, useEffectivePreferences } from "../store/preferences";
import type { Conditions } from "../types";

interface BeachPageProps {
  user: AuthUser | null;
  onSignIn: () => void;
  onSignUp: () => void;
  onSignOut: () => void;
}

interface Reading {
  label: string;
  Icon: LucideIcon;
  value: string;
  unit: string;
  detail: string;
}

// Las 6 lecturas de "Condiciones ahora", con su detalle debajo
function readings(c: Conditions | null): Reading[] {
  const from = (degrees: number | null | undefined) => (degrees == null ? "" : `del ${compass(degrees)}`);
  return [
    {
      label: "Oleaje", Icon: Waves, value: formatValue(c?.waveHeight, 1), unit: "m",
      detail: [c?.wavePeriod != null && `Periodo ${formatValue(c.wavePeriod)} s`, from(c?.waveDirection)].filter(Boolean).join(", "),
    },
    {
      label: "Viento", Icon: Wind, value: formatValue(c?.windSpeed), unit: "km/h",
      detail: [from(c?.windDirection), c?.windGusts != null && `rachas de ${formatValue(c.windGusts)}`].filter(Boolean).join(", "),
    },
    { label: "Agua", Icon: Thermometer, value: formatValue(c?.waterTemperature), unit: "°C", detail: "" },
    { label: "Índice UV", Icon: Sun, value: formatValue(c?.uvIndex), unit: "", detail: c?.uvIndex != null ? uvLevel(c.uvIndex) : "" },
    { label: "Aire", Icon: Thermometer, value: formatValue(c?.airTemperature), unit: "°C", detail: "" },
    { label: "Nubes", Icon: Cloud, value: formatValue(c?.cloudCover), unit: "%", detail: "" },
  ];
}

const pad2 = (n: number) => String(n).padStart(2, "0");

// Ficha de una playa: /playas/:slug
export default function BeachPage({ user, onSignIn, onSignUp, onSignOut }: BeachPageProps) {
  const { slug = "" } = useParams();
  const beaches = useBeaches((s) => s.beaches);
  const loadingBeaches = useBeaches((s) => s.loading);
  const fetchBeaches = useBeaches((s) => s.fetchBeaches);
  const chosenPlans = useCurrentPreferences().plans;
  const preferences = useEffectivePreferences(); // las de la cuenta si hay sesión

  // Resultado de pedir las horas, con la playa a la que pertenece (hours: null = error).
  // Si la URL cambia a otra playa, el resultado anterior deja de valer sin tener que borrarlo.
  const [result, setResult] = useState<{ slug: string; hours: Conditions[] | null } | null>(null);
  const hours = result?.slug === slug ? result.hours ?? [] : [];
  const hoursError = result?.slug === slug && result.hours === null;
  const [reporting, setReporting] = useState(false);
  const [reportsVersion, setReportsVersion] = useState(0); // sube al publicar: la sección vuelve a pedirlos

  // Si se entra directamente por la URL, las playas aún no están cargadas
  useEffect(() => {
    if (beaches.length === 0) void fetchBeaches();
  }, [beaches.length, fetchBeaches]);

  // Condiciones hora a hora de esta playa
  useEffect(() => {
    let cancelled = false; // si cambia la playa antes de que llegue la respuesta, se descarta
    fetchConditions(slug)
      .then((data) => { if (!cancelled) setResult({ slug, hours: data }); })
      .catch(() => { if (!cancelled) setResult({ slug, hours: null }); });
    return () => { cancelled = true; };
  }, [slug]);

  const header = <Header compact onSignIn={onSignIn} onSignOut={onSignOut} onSignUp={onSignUp} user={user} />;
  const beach = beaches.find((b) => b.slug === slug);

  if (!beach) {
    return (
      <div className="min-h-screen bg-background">
        {header}
        <main className="mx-auto max-w-[1400px] px-5 py-10 md:px-10">
          <p className="text-muted">{loadingBeaches || beaches.length === 0 ? "Cargando playa…" : "No encontramos esa playa."}</p>
          <Link className="mt-4 inline-block font-bold text-primary" to="/">Volver a tus recomendaciones</Link>
        </main>
      </div>
    );
  }

  const now = new Date();
  const current = currentHour(hours, now) ?? beach.current;
  const recommendation = score(beach, preferences, current);
  const window = bestWindow(hours, beach, preferences, now);
  const today = hoursOfDay(hours, localTime(now).day, 6, 21);
  const days = nextDays(hours, now);
  const planNames = plans.filter((p) => chosenPlans.includes(p.id)).map((p) => p.label.toLowerCase());
  const directions = `https://www.google.com/maps/dir/?api=1&destination=${beach.latitude},${beach.longitude}`;

  return (
    <div className="min-h-screen bg-background">
      {header}

      <main className="mx-auto max-w-[1400px] space-y-10 px-5 py-6 md:px-10">
        <Link className="inline-flex items-center gap-1 text-sm font-bold text-primary hover:underline" to="/">
          <ChevronLeft aria-hidden="true" size={16} />
          Volver a tus recomendaciones
        </Link>

        {/* Cabecera de la ficha: foto (si hay) a la izquierda; nombre, puntuación y por qué a la derecha */}
        <section className={`grid items-center gap-8 ${beach.photoUrl ? "lg:grid-cols-[1.15fr_1fr]" : ""}`}>
          <BeachPhoto beach={beach} className="aspect-[16/10] rounded-jable shadow-jable-card" />
          <div className="space-y-5">
            <div className="flex flex-wrap items-end justify-between gap-6">
              <div>
                <h1 className="font-serif text-5xl text-foreground md:text-6xl">{beach.name}</h1>
                <p className="mt-2 text-muted">{beach.municipality}, Tenerife</p>
              </div>
              <div className="flex items-center gap-4">
                <span className="font-mono text-6xl text-primary" title="Puntuación de 0 a 100">{recommendation.score}</span>
                <p className="leading-tight">
                  <span className="block text-lg font-bold text-primary">{scoreLabel(recommendation.score)} para ti</span>
                  <span className="text-sm text-muted">
                    {planNames.length ? `Según tus planes: ${planNames.join(", ")}` : "Sin planes elegidos"}
                  </span>
                </p>
              </div>
            </div>
            <RecommendationPills recommendation={recommendation} />
            <div className="flex flex-wrap gap-3">
              <a
                className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 font-bold text-white transition hover:bg-primary-dark"
                href={directions}
                rel="noopener noreferrer"
                target="_blank"
              >
                <Navigation aria-hidden="true" size={16} />
                Cómo llegar
              </a>
              <FavoriteButton slug={beach.slug} variant="full" />
            </div>
            {/* Reportar: debajo de "Cómo llegar", no como botón flotante */}
            <button
              className="flex w-full items-center gap-3 rounded-jable border border-dashed border-primary/40 bg-surface px-4 py-3 text-left transition hover:bg-sand"
              onClick={() => setReporting(true)}
              type="button"
            >
              <Megaphone aria-hidden="true" className="shrink-0 text-coral" size={20} />
              <span>
                <span className="block font-bold text-foreground">Reportar cómo está</span>
                <span className="block text-sm text-muted">Bandera, medusas, aparcamiento… Ayudas a quien viene detrás.</span>
              </span>
            </button>
          </div>
        </section>

        {/* Condiciones de esta hora */}
        <section aria-labelledby="condiciones-ahora">
          <div className="flex items-baseline gap-3">
            <h2 className="font-serif text-3xl text-foreground" id="condiciones-ahora">Condiciones ahora</h2>
            {current && (
              <span className="text-sm text-muted">Hoy a las {pad2(localTime(current.time).hour)}:00. Se actualiza cada hora.</span>
            )}
          </div>
          <dl className="mt-4 grid grid-cols-2 gap-6 border-y border-line py-5 sm:grid-cols-3 lg:grid-cols-6">
            {readings(current).map(({ label, Icon, value, unit, detail }) => (
              <div key={label}>
                <dt className="flex items-center gap-1.5 text-sm text-muted">
                  <Icon aria-hidden="true" size={16} />
                  {label}
                </dt>
                <dd className="mt-1">
                  <span className="text-3xl font-bold text-foreground tabular-nums">{value}</span>
                  {value !== "–" && unit && <span className="ml-1 text-muted">{unit}</span>}
                  {detail && <span className="mt-1 block text-sm text-muted">{detail}</span>}
                </dd>
              </div>
            ))}
          </dl>
        </section>

        <BeachReports slug={beach.slug} version={reportsVersion} />

        {/* Curva de oleaje del día */}
        <section aria-labelledby="mar-hoy">
          <div className="flex flex-wrap items-baseline gap-3">
            <h2 className="font-serif text-3xl text-foreground" id="mar-hoy">El mar hoy</h2>
            <span className="text-sm text-muted">Altura de ola por horas.</span>
            {window && (
              <span className="text-sm font-bold text-primary">
                Mejor de {pad2(window.from)}:00 a {pad2(window.to)}:00
              </span>
            )}
          </div>
          <div className="mt-4 rounded-jable bg-surface p-5 shadow-jable-card">
            {hoursError ? (
              <p className="text-danger">No se pudo cargar la previsión.</p>
            ) : (
              <WaveChart hours={today} now={now} window={window} />
            )}
          </div>
        </section>

        {/* Próximos días */}
        {days.length > 0 && (
          <section aria-labelledby="proximos-dias">
            <h2 className="font-serif text-3xl text-foreground" id="proximos-dias">Próximos días</h2>
            <ul className="mt-4 grid grid-cols-2 gap-4 lg:grid-cols-4">
              {days.map((d) => (
                <li key={d.day} className="rounded-jable bg-surface p-4 shadow-jable-card">
                  <p className="font-bold text-foreground first-letter:uppercase">{d.label}</p>
                  <p className="mt-2 flex items-center gap-1.5 text-sm text-foreground">
                    <Waves aria-hidden="true" className="text-muted" size={16} />
                    {formatValue(d.waveMin, 1)}–{formatValue(d.waveMax, 1)} m
                  </p>
                  <p className="flex items-center gap-1.5 text-sm text-foreground">
                    <Wind aria-hidden="true" className="text-muted" size={16} />
                    hasta {formatValue(d.windMax)} km/h
                  </p>
                  <p className="flex items-center gap-1.5 text-sm text-foreground">
                    <Thermometer aria-hidden="true" className="text-muted" size={16} />
                    agua a {formatValue(d.water)} °C
                  </p>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* Características de la playa */}
        <section aria-labelledby="que-tiene">
          <h2 className="font-serif text-3xl text-foreground" id="que-tiene">Qué tiene</h2>
          <dl className="mt-4 grid gap-x-12 sm:grid-cols-2 lg:grid-cols-3">
            {beachFeatures(beach).map((item) => (
              <div key={item.label} className="flex justify-between border-b border-line py-3">
                <dt className="flex items-center gap-2 text-foreground">
                  <item.Icon aria-hidden="true" className="text-muted" size={18} />
                  {item.label}
                </dt>
                <dd className={`font-bold ${item.value === "Sin datos" ? "text-muted" : "text-foreground"}`}>{item.value}</dd>
              </div>
            ))}
          </dl>
        </section>

        {reporting && (
          <ReportDialog
            beachName={beach.name}
            onClose={() => setReporting(false)}
            onPublished={() => {
              setReportsVersion((v) => v + 1);
              void fetchBeaches(); // el ranking y la puntuación de la ficha lo tienen en cuenta
            }}
            slug={beach.slug}
          />
        )}

        <footer className="border-t border-line pt-4 text-xs text-muted">
          Condiciones: Open-Meteo Marine y Weather (DWD). Cada valor es una estimación de unos 5 km alrededor de la playa.
          Ficha de la playa: © OpenStreetMap contributors (ODbL).
        </footer>
      </main>
    </div>
  );
}
