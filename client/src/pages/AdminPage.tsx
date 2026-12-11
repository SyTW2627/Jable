import { cloneElement, useEffect, useId, useState, type FormEvent, type ReactElement, type ReactNode } from "react";
import { ArrowRight, MapPin, Plus, Search } from "lucide-react";
import { Link, useNavigate, useParams } from "react-router";
import { createBeach, getAdminBeach, updateBeach } from "../api";
import type { AuthUser } from "../auth";
import {
  emptyForm, formFromBeach, islandLabels, roundCoordinate, toPayload, yesNoFields, type BeachForm,
} from "../beachForm";
import Header from "../components/Header";
import LocationPicker from "../components/LocationPicker";
import { surfaceLabels, waterQualityLabels } from "../labels";
import { useBeaches } from "../store/beaches";
import type { AdminBeach } from "../types";

interface AdminPageProps {
  user: AuthUser | null;
  onSignIn: () => void;
  onSignUp: () => void;
  onSignOut: () => void;
}

const inputClass =
  "mt-1.5 block min-h-11 w-full rounded-lg border border-sand bg-white px-3 text-base outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15";

// Etiqueta con su campo. La ayuda va fuera de la etiqueta (si no, formaría parte del nombre del campo)
// y se enlaza con aria-describedby para que el lector de pantalla la lea después
function Field({ label, hint, children }: { label: string; hint?: string; children: ReactElement<{ "aria-describedby"?: string }> }) {
  const hintId = useId();
  return (
    <div>
      <label className="block text-sm font-medium text-foreground">
        {label}
        {hint ? cloneElement(children, { "aria-describedby": hintId }) : children}
      </label>
      {hint && <p className="mt-1 text-xs text-muted" id={hintId}>{hint}</p>}
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="border-b border-line py-6 last:border-b-0">
      <legend className="float-left mb-4 w-full font-serif text-xl text-foreground">{title}</legend>
      <div className="clear-both grid gap-4 sm:grid-cols-2">{children}</div>
    </fieldset>
  );
}

// Formulario para añadir (sin original) o editar (con original) una playa
function BeachEditor({ original, onSaved }: { original?: AdminBeach; onSaved: (beach: AdminBeach, created: boolean) => void }) {
  const [form, setForm] = useState<BeachForm>(original ? formFromBeach(original) : emptyForm);
  const [status, setStatus] = useState<"idle" | "saving">("idle");
  const [error, setError] = useState<string | null>(null);

  const set = (field: keyof BeachForm) => (event: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [field]: event.target.value }));

  const latitude = Number(form.latitude.replace(",", "."));
  const longitude = Number(form.longitude.replace(",", "."));
  const hasPosition = form.latitude.trim() !== "" && form.longitude.trim() !== "" && Number.isFinite(latitude) && Number.isFinite(longitude);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const payload = toPayload(form, original);
    if ("error" in payload) {
      setError(payload.error);
      return;
    }
    if (original && Object.keys(payload.data).length === 0) {
      setError("No has cambiado nada");
      return;
    }
    setStatus("saving");
    setError(null);
    try {
      const saved = original ? await updateBeach(original.slug, payload.data) : await createBeach(payload.data);
      onSaved(saved, !original);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo guardar la playa");
    } finally {
      setStatus("idle");
    }
  }

  return (
    <form noValidate onSubmit={(event) => { void submit(event); }}>
      <Section title="Datos básicos">
        <Field label="Nombre">
          <input className={inputClass} maxLength={120} onChange={set("name")} required value={form.name} />
        </Field>
        <Field label="Municipio">
          <input className={inputClass} maxLength={120} onChange={set("municipality")} required value={form.municipality} />
        </Field>
        <Field label="Isla">
          <select className={inputClass} onChange={set("island")} value={form.island}>
            {Object.entries(islandLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </Field>
        {original ? (
          <Field hint="No se puede cambiar: el seed actualiza las playas por este identificador" label="Identificador de OpenStreetMap">
            <input className={`${inputClass} bg-sand/40 text-muted`} readOnly value={form.osmId} />
          </Field>
        ) : (
          <Field hint='Opcional. Como "way/123456"; si la playa no está en OpenStreetMap, déjalo vacío' label="Identificador de OpenStreetMap">
            <input className={inputClass} onChange={set("osmId")} placeholder="way/123456" value={form.osmId} />
          </Field>
        )}
      </Section>

      <Section title="Ubicación">
        <div className="sm:col-span-2">
          <p className="mb-2 flex items-center gap-1.5 text-sm text-muted">
            <MapPin aria-hidden="true" size={16} />
            Haz clic en el mapa para colocar la playa, o escribe las coordenadas.
          </p>
          <LocationPicker
            latitude={hasPosition ? latitude : null}
            longitude={hasPosition ? longitude : null}
            onPick={(lat, lon) => setForm((f) => ({ ...f, latitude: roundCoordinate(lat), longitude: roundCoordinate(lon) }))}
          />
        </div>
        <Field label="Latitud">
          <input className={inputClass} inputMode="decimal" onChange={set("latitude")} placeholder="28.04" required value={form.latitude} />
        </Field>
        <Field label="Longitud">
          <input className={inputClass} inputMode="decimal" onChange={set("longitude")} placeholder="-16.54" required value={form.longitude} />
        </Field>
        <Field hint="Grados hacia donde mira la playa: 0 norte, 90 este, 180 sur, 270 oeste. Vacío si no se sabe" label="Orientación">
          <input className={inputClass} inputMode="numeric" onChange={set("orientation")} value={form.orientation} />
        </Field>
        <div className="hidden sm:block" />
        <Field hint="Opcional: un punto un poco mar adentro para pedir el oleaje si en la orilla no hay datos" label="Latitud del punto de oleaje">
          <input className={inputClass} inputMode="decimal" onChange={set("marineLatitude")} value={form.marineLatitude} />
        </Field>
        <Field label="Longitud del punto de oleaje">
          <input className={inputClass} inputMode="decimal" onChange={set("marineLongitude")} value={form.marineLongitude} />
        </Field>
      </Section>

      <Section title="Características">
        <Field label="Superficie">
          <select className={inputClass} onChange={set("surface")} value={form.surface}>
            <option value="">No lo sabemos</option>
            {Object.entries(surfaceLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </Field>
        <Field label="Calidad del agua">
          <select className={inputClass} onChange={set("waterQuality")} value={form.waterQuality}>
            <option value="">No lo sabemos</option>
            {Object.entries(waterQualityLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </Field>
        {yesNoFields.map(({ field, label }) => (
          <Field key={field} label={label}>
            <select className={inputClass} onChange={set(field)} value={form[field]}>
              <option value="">No lo sabemos</option>
              <option value="true">Sí</option>
              <option value="false">No</option>
            </select>
          </Field>
        ))}
      </Section>

      <Section title="Foto">
        <p className="text-sm text-muted sm:col-span-2">
          Solo fotos con licencia libre (por ejemplo, de Wikimedia Commons). La ficha muestra el autor y la licencia con sus enlaces.
        </p>
        <div className="sm:col-span-2">
          <Field hint="https://… o /photos/… si está en client/public/photos" label="Dirección de la foto">
            <input className={inputClass} onChange={set("photoUrl")} value={form.photoUrl} />
          </Field>
        </div>
        <Field label="Autor">
          <input className={inputClass} onChange={set("photoAuthor")} value={form.photoAuthor} />
        </Field>
        <Field label="Licencia" hint='Como "CC BY-SA 4.0"'>
          <input className={inputClass} onChange={set("photoLicense")} value={form.photoLicense} />
        </Field>
        <Field label="Enlace de la licencia">
          <input className={inputClass} onChange={set("photoLicenseUrl")} value={form.photoLicenseUrl} />
        </Field>
        <Field label="Página de la foto">
          <input className={inputClass} onChange={set("photoSource")} value={form.photoSource} />
        </Field>
      </Section>

      {error && <p className="mt-2 rounded-lg bg-danger/10 px-4 py-3 text-sm text-danger" role="alert">{error}</p>}
      <button
        className="mt-6 rounded-full bg-primary px-6 py-3 font-bold text-white transition hover:bg-primary-dark disabled:opacity-60"
        disabled={status === "saving"}
        type="submit"
      >
        {status === "saving" ? "Guardando…" : original ? "Guardar cambios" : "Añadir playa"}
      </button>
    </form>
  );
}

// Carga la playa completa antes de mostrar el formulario de edición
function EditBeach({ slug, onSaved }: { slug: string; onSaved: (beach: AdminBeach, created: boolean) => void }) {
  const [beach, setBeach] = useState<AdminBeach | "error" | null>(null);

  useEffect(() => {
    let cancelled = false;
    getAdminBeach(slug)
      .then((b) => { if (!cancelled) setBeach(b); })
      .catch(() => { if (!cancelled) setBeach("error"); });
    return () => { cancelled = true; };
  }, [slug]);

  if (beach === null) return <p className="py-6 text-muted" role="status">Cargando la playa…</p>;
  if (beach === "error") return <p className="py-6 text-danger" role="alert">No se pudo cargar la playa.</p>;
  return <BeachEditor onSaved={onSaved} original={beach} />;
}

// Panel de administración: lista de playas a la izquierda y formulario a la derecha.
// /admin → añadir una playa; /admin/playas/:slug → editarla
export default function AdminPage({ user, onSignIn, onSignUp, onSignOut }: AdminPageProps) {
  const { slug } = useParams();
  const navigate = useNavigate();
  const beaches = useBeaches((s) => s.beaches);
  const fetchBeaches = useBeaches((s) => s.fetchBeaches);
  const [query, setQuery] = useState("");
  const [saved, setSaved] = useState<{ name: string; slug: string; created: boolean } | null>(null);
  const [version, setVersion] = useState(0); // al guardar se vuelve a cargar la playa desde la API

  const isAdmin = user?.role === "ADMIN";
  useEffect(() => {
    if (isAdmin && beaches.length === 0) void fetchBeaches();
  }, [isAdmin, beaches.length, fetchBeaches]);

  const header = <Header compact onSignIn={onSignIn} onSignOut={onSignOut} onSignUp={onSignUp} user={user} />;

  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-background">
        {header}
        <main className="mx-auto max-w-[1400px] px-5 py-16 text-center md:px-10">
          <h1 className="font-serif text-4xl text-foreground">Panel de administración</h1>
          <p className="mt-3 text-muted">Esta página es solo para administradores.</p>
          {user ? (
            <Link className="mt-6 inline-block rounded-full bg-primary px-6 py-3 font-bold text-white hover:bg-primary-dark" to="/">
              Volver al inicio
            </Link>
          ) : (
            <button className="mt-6 rounded-full bg-primary px-6 py-3 font-bold text-white hover:bg-primary-dark" onClick={onSignIn} type="button">
              Iniciar sesión
            </button>
          )}
        </main>
      </div>
    );
  }

  function handleSaved(beach: AdminBeach, created: boolean) {
    setSaved({ name: beach.name, slug: beach.slug, created });
    setVersion((v) => v + 1);
    void fetchBeaches(); // la lista, el mapa y el ranking ya la incluyen
    if (created) void navigate(`/admin/playas/${beach.slug}`);
  }

  const normalized = query.trim().toLowerCase();
  const filtered = beaches.filter((b) => b.name.toLowerCase().includes(normalized) || b.municipality.toLowerCase().includes(normalized));

  return (
    <div className="min-h-screen bg-background">
      {header}
      <main className="mx-auto grid max-w-[1400px] gap-8 px-5 py-8 md:px-10 lg:grid-cols-[300px_1fr]">
        <aside>
          <h1 className="font-serif text-3xl text-foreground">Panel de administración</h1>
          <Link
            className="mt-5 flex items-center justify-center gap-2 rounded-full bg-primary px-4 py-2.5 font-bold text-white transition hover:bg-primary-dark"
            onClick={() => setSaved(null)}
            to="/admin"
          >
            <Plus aria-hidden="true" size={18} />
            Añadir playa
          </Link>
          <label className="relative mt-5 block">
            <span className="sr-only">Buscar playa</span>
            <Search aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" size={16} />
            <input
              className="min-h-10 w-full rounded-full border border-line bg-surface pl-9 pr-3 text-sm outline-none focus:border-primary"
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Buscar playa"
              value={query}
            />
          </label>
          <nav aria-label="Playas" className="mt-3 max-h-[60vh] overflow-y-auto rounded-jable border border-line bg-surface">
            <ul>
              {filtered.map((b) => (
                <li className="border-b border-line last:border-b-0" key={b.slug}>
                  <Link
                    aria-current={b.slug === slug ? "page" : undefined}
                    className={`block px-4 py-2.5 text-sm transition hover:bg-sand ${b.slug === slug ? "bg-sand font-bold text-primary-dark" : "text-foreground"}`}
                    onClick={() => setSaved(null)}
                    to={`/admin/playas/${b.slug}`}
                  >
                    {b.name}
                    <span className="block text-xs font-normal text-muted">{b.municipality}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </aside>

        <section className="rounded-jable bg-surface px-6 py-4 shadow-jable-card md:px-8">
          <h2 className="pt-4 font-serif text-2xl text-foreground">
            {slug ? `Editar ${beaches.find((b) => b.slug === slug)?.name ?? "playa"}` : "Añadir una playa"}
          </h2>
          {saved && (
            <p className="mt-4 flex flex-wrap items-center gap-2 rounded-lg bg-success/10 px-4 py-3 text-sm text-foreground" role="status">
              {saved.created ? `Playa añadida: ${saved.name}.` : `Cambios guardados en ${saved.name}.`}
              <Link className="inline-flex items-center gap-1 font-bold text-primary underline" to={`/playas/${saved.slug}`}>
                Ver ficha <ArrowRight aria-hidden="true" size={14} />
              </Link>
            </p>
          )}
          {/* key: al cambiar de playa el formulario empieza de cero */}
          {slug
            ? <EditBeach key={`${slug}-${version}`} onSaved={handleSaved} slug={slug} />
            : <BeachEditor key="new" onSaved={handleSaved} />}
        </section>
      </main>
    </div>
  );
}
