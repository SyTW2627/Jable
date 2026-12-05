import { useEffect, useState } from "react";
import {
  Accessibility, Baby, CupSoda, Dog, Droplet, Flag, Heart, LifeBuoy, LogOut, SlidersHorizontal, SquareParking, Sun,
  Thermometer, UserRound, Waves, Wind, type LucideIcon,
} from "lucide-react";
import { Link, Navigate, NavLink, useParams } from "react-router";
import { getMyReports, type SavedPreferences } from "../api";
import type { AuthUser } from "../auth";
import FavoriteButton from "../components/FavoriteButton";
import Header from "../components/Header";
import { formatValue, timeAgo, timeLeft } from "../format";
import { initials, scoreLabel } from "../labels";
import { featureOptions, plans, preferencesFromPlans, type FeatureField, type PlanId } from "../plans";
import { reportIcons, reportLabel } from "../reports";
import { DEFAULT_MAX_WAVES, DEFAULT_MAX_WIND, DEFAULT_MIN_WATER, rankBeaches, score } from "../recommender";
import { useBeaches } from "../store/beaches";
import { useFavorites } from "../store/favorites";
import { useEffectivePreferences, usePreferences } from "../store/preferences";
import type { Beach, MyReport, Preferences } from "../types";

interface ProfilePageProps {
  user: AuthUser | null;
  onSignIn: () => void;
  onSignUp: () => void;
  onSignOut: () => void;
}

const planIcons: Record<PlanId, LucideIcon> = { calm: Droplet, surf: Waves, kids: Baby, accessible: Accessibility };
const featureIcons: Record<FeatureField, LucideIcon> = {
  needsLifeguard: LifeBuoy, needsAccessible: Accessibility, needsParking: SquareParking, needsDogs: Dog,
  wantsBlueFlag: Flag, wantsBeachBar: CupSoda, wantsNudism: Sun,
};

// Los tres límites de "Cuánto mar aguantas". null en las preferencias = valor por defecto del recomendador
type LimitField = "maxWaveHeight" | "maxWindSpeed" | "minWaterTemperature";
const limits: {
  field: LimitField; label: string; Icon: LucideIcon; min: number; max: number; step: number;
  unit: string; decimals: number; byDefault: number; hint: string;
}[] = [
  { field: "maxWaveHeight", label: "Ola máxima", Icon: Waves, min: 0, max: 2.5, step: 0.1, unit: "m", decimals: 1,
    byDefault: DEFAULT_MAX_WAVES, hint: "Por encima, la playa baja en el ranking" },
  { field: "maxWindSpeed", label: "Viento máximo", Icon: Wind, min: 0, max: 50, step: 1, unit: "km/h", decimals: 0,
    byDefault: DEFAULT_MAX_WIND, hint: "Viento medio en la playa" },
  { field: "minWaterTemperature", label: "Agua mínima", Icon: Thermometer, min: 17, max: 25, step: 0.5, unit: "°C",
    decimals: 1, byDefault: DEFAULT_MIN_WATER, hint: "Por debajo, la playa baja en el ranking" },
];

const sections = ["favoritas", "reportes", "cuenta"]; // y sin sección: preferencias

// "octubre de 2026"
function memberSince(createdAt: string | undefined) {
  return createdAt ? new Date(createdAt).toLocaleDateString("es-ES", { month: "long", year: "numeric" }) : null;
}

// Puntuación de hoy de una playa con las preferencias del usuario
function todayScore(beach: Beach, preferences: Preferences) {
  return score(beach, preferences, beach.current);
}

// ---------- Piezas del formulario de preferencias

function Section({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <section className="border-b border-line py-8 last:border-b-0">
      <h2 className="text-lg font-bold text-foreground">{title}</h2>
      {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
      <div className="mt-5">{children}</div>
    </section>
  );
}

function LimitSlider({ limit, value, onChange }: {
  limit: (typeof limits)[number]; value: number | null; onChange: (value: number | null) => void;
}) {
  const shown = value ?? limit.byDefault;
  return (
    <div className="mb-7 last:mb-0">
      <div className="flex items-center justify-between">
        <label className="flex items-center gap-2 font-bold text-foreground" htmlFor={limit.field}>
          <limit.Icon aria-hidden="true" className="text-muted" size={18} />
          {limit.label}
        </label>
        <span className="font-mono font-bold text-primary">
          {formatValue(shown, limit.decimals)} {limit.unit}
          {value === null && <span className="ml-2 font-sans text-xs font-normal text-muted">(por defecto)</span>}
        </span>
      </div>
      <input
        className="mt-3 w-full accent-primary"
        id={limit.field}
        max={limit.max}
        min={limit.min}
        onChange={(event) => onChange(Number(event.target.value))}
        step={limit.step}
        type="range"
        value={shown}
      />
      <div className="mt-1 flex justify-between text-xs text-muted">
        <span>{formatValue(limit.min, limit.decimals)} {limit.unit}</span>
        <span>{limit.hint}</span>
        <span>{formatValue(limit.max, limit.decimals)} {limit.unit}</span>
      </div>
      {value !== null && (
        <button className="mt-2 text-xs font-bold text-primary hover:underline" onClick={() => onChange(null)} type="button">
          Usar el valor por defecto ({formatValue(limit.byDefault, limit.decimals)} {limit.unit})
        </button>
      )}
    </div>
  );
}

function Switch({ label, Icon, checked, onToggle }: { label: string; Icon: LucideIcon; checked: boolean; onToggle: () => void }) {
  return (
    <div className="flex items-center justify-between py-2.5">
      <span className="flex items-center gap-3 text-foreground">
        <Icon aria-hidden="true" className="text-muted" size={18} />
        {label}
      </span>
      <button
        aria-checked={checked}
        aria-label={label}
        className={`relative h-7 w-12 rounded-full transition ${checked ? "bg-primary" : "bg-line"}`}
        onClick={onToggle}
        role="switch"
        type="button"
      >
        <span className={`absolute top-1 size-5 rounded-full bg-surface shadow transition-all ${checked ? "left-6" : "left-1"}`} />
      </button>
    </div>
  );
}

// ---------- Secciones

function PreferencesSection({ draft, update, dirty, onSave, onDiscard, status }: {
  draft: SavedPreferences;
  update: (change: (p: SavedPreferences) => SavedPreferences) => void;
  dirty: boolean;
  onSave: () => void;
  onDiscard: () => void;
  status: "idle" | "saving" | "saved" | "error";
}) {
  return (
    <>
      <h1 className="font-serif text-4xl text-foreground md:text-5xl">Tus preferencias</h1>
      <p className="mt-3 max-w-xl text-muted">
        Ordenan las playas de la pantalla principal. Se guardan en tu cuenta y las ves igual en cualquier dispositivo.
      </p>

      <Section title="Qué sueles hacer">
        <div className="flex flex-wrap gap-2">
          {plans.map(({ id, label }) => {
            const Icon = planIcons[id];
            const active = draft.plans.includes(id);
            return (
              <button
                key={id}
                aria-pressed={active}
                className={`flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-bold transition ${
                  active ? "border-primary bg-primary text-white" : "border-line bg-surface text-foreground hover:bg-sand"
                }`}
                onClick={() => update((p) => ({ ...p, plans: active ? p.plans.filter((x) => x !== id) : [...p.plans, id] }))}
                type="button"
              >
                <Icon aria-hidden="true" size={16} />
                {label}
              </button>
            );
          })}
        </div>
      </Section>

      <Section title="Cuánto mar aguantas">
        {limits.map((limit) => (
          <LimitSlider key={limit.field} limit={limit} onChange={(value) => update((p) => ({ ...p, [limit.field]: value }))} value={draft[limit.field]} />
        ))}
      </Section>

      <Section subtitle="Las playas que seguro no lo tienen no aparecen en tus recomendaciones." title="Imprescindibles">
        {featureOptions.filter((o) => o.mustHave).map((o) => (
          <Switch key={o.field} checked={draft[o.field]} Icon={featureIcons[o.field]} label={o.label} onToggle={() => update((p) => ({ ...p, [o.field]: !p[o.field] }))} />
        ))}
      </Section>

      <Section subtitle="No dejan fuera ninguna playa: suben en el ranking a las que lo tienen." title="Lo que valoras">
        {featureOptions.filter((o) => !o.mustHave).map((o) => (
          <Switch key={o.field} checked={draft[o.field]} Icon={featureIcons[o.field]} label={o.label} onToggle={() => update((p) => ({ ...p, [o.field]: !p[o.field] }))} />
        ))}
      </Section>

      <div className="flex flex-wrap items-center gap-5 pt-6">
        <button
          className="rounded-full bg-primary px-6 py-3 font-bold text-white transition hover:bg-primary-dark disabled:cursor-not-allowed disabled:opacity-50"
          disabled={!dirty || status === "saving"}
          onClick={onSave}
          type="button"
        >
          {status === "saving" ? "Guardando…" : "Guardar cambios"}
        </button>
        {dirty && (
          <>
            <button className="font-bold text-primary hover:underline" onClick={onDiscard} type="button">Descartar</button>
            <span className="text-sm text-danger" role="status">Tienes cambios sin guardar</span>
          </>
        )}
        {!dirty && status === "saved" && <span className="text-sm text-success" role="status">Cambios guardados</span>}
        {status === "error" && <span className="text-sm text-danger" role="alert">No se pudieron guardar los cambios</span>}
      </div>
    </>
  );
}

function FavoritesSection({ favorites, preferences }: { favorites: Beach[]; preferences: Preferences }) {
  return (
    <>
      <h1 className="font-serif text-4xl text-foreground md:text-5xl">Tus favoritas</h1>
      <p className="mt-3 text-muted">Con su puntuación de hoy según tus preferencias.</p>
      {favorites.length === 0 ? (
        <p className="mt-8 text-muted">Aún no tienes favoritas. Pulsa el corazón en una playa para guardarla aquí.</p>
      ) : (
        <ul className="mt-6 space-y-3">
          {favorites.map((beach) => {
            const result = todayScore(beach, preferences);
            return (
              <li key={beach.slug} className="flex items-center gap-4 rounded-jable bg-surface p-4 shadow-jable-card">
                <span className="w-14 shrink-0 text-center font-mono text-3xl text-primary">{result.score}</span>
                <div className="min-w-0 flex-1">
                  <Link className="text-lg font-bold text-foreground hover:underline" to={`/playas/${beach.slug}`}>{beach.name}</Link>
                  <p className="text-sm text-muted">
                    {beach.municipality} · {result.excluded ? "No cumple tus imprescindibles" : scoreLabel(result.score)}
                  </p>
                </div>
                <FavoriteButton slug={beach.slug} />
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

// Reportes propios: null = cargando, "error" = no se pudieron pedir
type MyReports = MyReport[] | null | "error";

function ReportsSection({ reports }: { reports: MyReports }) {
  const now = new Date();
  return (
    <>
      <h1 className="font-serif text-4xl text-foreground md:text-5xl">Mis reportes</h1>
      <p className="mt-3 text-muted">Los últimos que has enviado. Los caducados ya no se ven en la playa.</p>
      {reports === "error" && <p className="mt-8 text-danger">No se pudieron cargar tus reportes.</p>}
      {reports === null && <p className="mt-8 text-muted">Cargando…</p>}
      {Array.isArray(reports) && reports.length === 0 && (
        <p className="mt-8 text-muted">
          Aún no has enviado reportes. En la ficha de una playa, pulsa «Reportar cómo está».
        </p>
      )}
      {Array.isArray(reports) && reports.length > 0 && (
        <ul className="mt-6 space-y-3">
          {reports.map((report) => {
            const { Icon, color } = reportIcons[report.type];
            const active = new Date(report.expiresAt) > now;
            return (
              <li key={report.id} className="flex gap-4 rounded-jable bg-surface p-4 shadow-jable-card">
                <Icon aria-hidden="true" className={`mt-0.5 shrink-0 ${color}`} size={22} />
                <div className="min-w-0 flex-1">
                  <p className="font-bold text-foreground">
                    {reportLabel(report.type, report.level)} en{" "}
                    <Link className="text-primary hover:underline" to={`/playas/${report.beach.slug}`}>{report.beach.name}</Link>
                  </p>
                  {report.comment && <p className="mt-1 text-foreground">{report.comment}</p>}
                  <p className="mt-1 text-sm text-muted">
                    {timeAgo(report.createdAt, now)}. {active ? `Caduca en ${timeLeft(report.expiresAt, now)}` : "Caducado"}.
                    {" "}Útil para {report.usefulCount} {report.usefulCount === 1 ? "persona" : "personas"}.
                  </p>
                </div>
                <span className={`h-fit shrink-0 rounded-full px-3 py-1 text-xs font-bold ${active ? "bg-success/15 text-foreground" : "bg-sand text-muted"}`}>
                  {active ? "Vigente" : "Caducado"}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

// Tarjeta "Tus reportes" de la columna derecha: enviados, veces útiles y el último
function ReportsCard({ reports }: { reports: MyReports }) {
  const list = Array.isArray(reports) ? reports : [];
  const [last] = list;
  const useful = list.reduce((sum, r) => sum + r.usefulCount, 0);
  return (
    <section aria-labelledby="tus-reportes" className="rounded-jable bg-sand p-5">
      <h2 className="font-serif text-2xl text-foreground" id="tus-reportes">Tus reportes</h2>
      {list.length === 0 ? (
        <p className="mt-2 text-sm text-muted">Aún no has enviado reportes.</p>
      ) : (
        <>
          <dl className="mt-3 grid grid-cols-2 gap-3">
            <div>
              <dt className="text-xs text-muted">Enviados</dt>
              <dd className="font-mono text-2xl text-primary">{list.length}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted">Veces útiles</dt>
              <dd className="font-mono text-2xl text-primary">{useful}</dd>
            </div>
          </dl>
          {last && (
            <p className="mt-3 text-sm text-foreground">
              El último: {reportLabel(last.type, last.level).toLowerCase()} en {last.beach.name}, {timeAgo(last.createdAt)}.
            </p>
          )}
          <Link className="mt-3 inline-block text-sm font-bold text-primary hover:underline" to="/perfil/reportes">Ver todos</Link>
        </>
      )}
    </section>
  );
}

function AccountSection({ user, onSignOut }: { user: AuthUser; onSignOut: () => void }) {
  const rows = [
    ["Nombre", user.name],
    ["Correo electrónico", user.email],
    ["Tipo de cuenta", user.role === "ADMIN" ? "Administrador" : "Usuario"],
    ["En Jable desde", memberSince(user.createdAt) ?? "—"],
  ];
  return (
    <>
      <h1 className="font-serif text-4xl text-foreground md:text-5xl">Tu cuenta</h1>
      <dl className="mt-6 max-w-xl divide-y divide-line rounded-jable bg-surface px-5 shadow-jable-card">
        {rows.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-4 py-4">
            <dt className="text-muted">{label}</dt>
            <dd className="font-bold text-foreground">{value}</dd>
          </div>
        ))}
      </dl>
      <button className="mt-6 flex items-center gap-2 font-bold text-primary hover:underline" onClick={onSignOut} type="button">
        <LogOut aria-hidden="true" size={18} />
        Cerrar sesión
      </button>
    </>
  );
}

// ---------- Página

// Perfil del usuario: /perfil (preferencias), /perfil/favoritas, /perfil/reportes y /perfil/cuenta.
// Solo con sesión: las preferencias y las favoritas son de la cuenta.
export default function ProfilePage({ user, onSignIn, onSignUp, onSignOut }: ProfilePageProps) {
  const { section } = useParams();
  const beaches = useBeaches((s) => s.beaches);
  const fetchBeaches = useBeaches((s) => s.fetchBeaches);
  const account = usePreferences((s) => s.account);
  const favoriteSlugs = useFavorites((s) => s.slugs);
  const savedPreferences = useEffectivePreferences();

  // Borrador de las preferencias: null mientras no se toque nada
  const [draft, setDraft] = useState<SavedPreferences | null>(null);
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [myReports, setMyReports] = useState<MyReports>(null);

  useEffect(() => {
    if (beaches.length === 0) void fetchBeaches();
  }, [beaches.length, fetchBeaches]);

  // Reportes propios (para "Mis reportes" y la tarjeta "Tus reportes")
  const userId = user?.id;
  useEffect(() => {
    if (userId === undefined) return;
    let cancelled = false;
    getMyReports()
      .then((reports) => { if (!cancelled) setMyReports(reports); })
      .catch(() => { if (!cancelled) setMyReports("error"); });
    return () => { cancelled = true; };
  }, [userId]);

  const header = <Header compact onSignIn={onSignIn} onSignOut={onSignOut} onSignUp={onSignUp} user={user} />;

  if (section && !sections.includes(section)) return <Navigate replace to="/perfil" />;

  if (!user || !account) {
    return (
      <div className="min-h-screen bg-background">
        {header}
        <main className="mx-auto max-w-[1400px] px-5 py-16 text-center md:px-10">
          <h1 className="font-serif text-4xl text-foreground">Tu perfil</h1>
          <p className="mt-3 text-muted">Inicia sesión para guardar tus preferencias y tus playas favoritas en tu cuenta.</p>
          <button className="mt-6 rounded-full bg-primary px-6 py-3 font-bold text-white hover:bg-primary-dark" onClick={onSignIn} type="button">
            Iniciar sesión
          </button>
        </main>
      </div>
    );
  }

  const current = draft ?? account;
  const dirty = draft !== null && JSON.stringify(draft) !== JSON.stringify(account);
  const favorites = favoriteSlugs
    .map((slug) => beaches.find((b) => b.slug === slug))
    .filter((b): b is Beach => b !== undefined);
  // Vista previa: el ranking con lo que se está editando (aunque aún no se haya guardado)
  const preview = rankBeaches(beaches, preferencesFromPlans(current.plans, current)).slice(0, 4);

  async function save() {
    if (!draft) return;
    setStatus("saving");
    try {
      await usePreferences.getState().saveAccount(draft);
      setDraft(null);
      setStatus("saved");
    } catch {
      setStatus("error");
    }
  }

  const menu: { to: string; label: string; Icon: LucideIcon; count?: number; end?: boolean }[] = [
    { to: "/perfil", label: "Preferencias", Icon: SlidersHorizontal, end: true },
    { to: "/perfil/favoritas", label: "Favoritas", Icon: Heart, count: favoriteSlugs.length },
    { to: "/perfil/reportes", label: "Mis reportes", Icon: Flag },
    { to: "/perfil/cuenta", label: "Cuenta", Icon: UserRound },
  ];

  return (
    <div className="min-h-screen bg-background">
      {header}
      <main className="mx-auto grid max-w-[1400px] gap-10 px-5 py-8 md:px-10 lg:grid-cols-[230px_1fr_320px]">
        {/* Columna izquierda: quién eres y menú */}
        <aside>
          <span aria-hidden="true" className="grid size-16 place-items-center rounded-full bg-primary text-xl font-bold text-white">
            {initials(user.name)}
          </span>
          <p className="mt-3 text-xl font-bold text-foreground">{user.name}</p>
          {memberSince(user.createdAt) && <p className="text-sm text-muted">En Jable desde {memberSince(user.createdAt)}</p>}
          <nav aria-label="Secciones del perfil" className="mt-6 space-y-1">
            {menu.map(({ to, label, Icon, count, end }) => (
              <NavLink
                key={to}
                className={({ isActive }) => `flex items-center gap-3 rounded-xl px-3 py-2.5 transition ${
                  isActive ? "bg-sand font-bold text-primary" : "text-foreground hover:bg-sand"
                }`}
                end={end ?? false}
                to={to}
              >
                <Icon aria-hidden="true" size={18} />
                <span className="flex-1">{label}</span>
                {count !== undefined && count > 0 && <span className="text-sm text-muted">{count}</span>}
              </NavLink>
            ))}
          </nav>
          <button className="mt-6 flex w-full items-center gap-3 border-t border-line px-3 pt-5 text-muted hover:text-foreground" onClick={onSignOut} type="button">
            <LogOut aria-hidden="true" size={18} />
            Cerrar sesión
          </button>
        </aside>

        {/* Centro: la sección elegida */}
        <div className="min-w-0">
          {section === "favoritas" && <FavoritesSection favorites={favorites} preferences={savedPreferences} />}
          {section === "reportes" && <ReportsSection reports={myReports} />}
          {section === "cuenta" && <AccountSection onSignOut={onSignOut} user={user} />}
          {!section && (
            <PreferencesSection
              dirty={dirty}
              draft={current}
              onDiscard={() => { setDraft(null); setStatus("idle"); }}
              onSave={() => { void save(); }}
              status={status}
              update={(change) => { setDraft(change(current)); setStatus("idle"); }}
            />
          )}
        </div>

        {/* Columna derecha */}
        <aside className="space-y-6">
          {!section && (
            <section aria-labelledby="vista-previa" className="rounded-jable bg-surface p-5 shadow-jable-card">
              <h2 className="font-serif text-2xl text-foreground" id="vista-previa">Así quedan tus playas hoy</h2>
              <p className="mt-1 text-xs text-muted">{dirty ? "Con los cambios sin guardar" : "Con tus preferencias"}</p>
              <ol className="mt-3 divide-y divide-line">
                {preview.map(({ beach, recommendation }) => (
                  <li key={beach.slug} className="flex items-center justify-between py-2.5">
                    <span className="font-bold text-foreground">{beach.name}</span>
                    <span className="font-mono text-xl text-primary">{recommendation.score}</span>
                  </li>
                ))}
              </ol>
            </section>
          )}

          <section aria-labelledby="favoritas-hoy">
            <h2 className="font-serif text-2xl text-foreground" id="favoritas-hoy">Tus favoritas hoy</h2>
            {favorites.length === 0 ? (
              <p className="mt-2 text-sm text-muted">Aún no tienes favoritas.</p>
            ) : (
              <ul className="mt-2 divide-y divide-line">
                {favorites.slice(0, 4).map((beach) => {
                  const result = todayScore(beach, savedPreferences);
                  const [warning] = result.warnings;
                  return (
                    <li key={beach.slug} className="flex items-center justify-between py-3">
                      <span>
                        <Link className="font-bold text-foreground hover:underline" to={`/playas/${beach.slug}`}>{beach.name}</Link>
                        <span className={`block text-xs ${warning ? "text-danger" : "text-muted"}`}>{warning ?? scoreLabel(result.score)}</span>
                      </span>
                      <span className="font-mono text-xl text-primary">{result.score}</span>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <ReportsCard reports={myReports} />
        </aside>
      </main>
    </div>
  );
}
