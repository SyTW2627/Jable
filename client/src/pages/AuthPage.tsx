import { useState, type FormEvent } from "react";
import { signIn, signUp, type AuthUser } from "../auth";

interface AuthPageProps {
  initialMode: "signin" | "signup";
  onAuthenticated: (user: AuthUser, mode: "signin" | "signup") => void;
  onClose: () => void;
}

export default function AuthPage({ initialMode, onAuthenticated, onClose }: AuthPageProps) {
  const [mode, setMode] = useState<"signin" | "signup">(initialMode);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (mode === "signup" && password !== confirmation) {
      setError("Las contraseñas no coinciden");
      return;
    }

    setIsSubmitting(true);
    try {
      const user = mode === "signup"
        ? await signUp(name, email, password)
        : await signIn(email, password);
      onAuthenticated(user, mode);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "No se pudo completar el acceso");
    } finally {
      setIsSubmitting(false);
    }
  }

  function changeMode(nextMode: "signin" | "signup") {
    setMode(nextMode);
    setError("");
  }

  return (
    <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-foreground/65 p-3 sm:p-6">
      <main aria-labelledby="auth-title" aria-modal="true" className="relative grid max-h-[calc(100vh-1.5rem)] w-full max-w-5xl overflow-y-auto rounded-xl bg-surface text-foreground shadow-2xl sm:max-h-[calc(100vh-3rem)] lg:grid-cols-[1.05fr_0.95fr]" role="dialog">
      <section
        className="relative flex min-h-[160px] flex-col justify-between overflow-hidden bg-cover bg-center px-6 py-5 text-white sm:min-h-[190px] sm:px-10 lg:min-h-[640px] lg:px-12 lg:py-10"
        style={{ backgroundImage: "linear-gradient(180deg, rgb(0 42 51 / 0.1), rgb(0 42 51 / 0.78)), url('https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1600&q=85')" }}
      >
        <div className="flex items-center justify-between">
          <span className="w-fit text-xl font-bold tracking-[0.18em] text-white">JABLE</span>
          <button aria-label="Cerrar" className="grid size-9 place-items-center rounded-full bg-black/25 text-2xl leading-none text-white transition hover:bg-black/45" onClick={onClose} type="button">
            ×
          </button>
        </div>
        <div className="relative max-w-xl py-6 lg:pb-10">
          <p className="mb-3 text-xs font-semibold uppercase tracking-[0.22em] text-white/75">Tu próxima escapada empieza aquí</p>
          <h2 className="font-serif text-2xl leading-tight sm:text-3xl lg:text-4xl">El mar siempre tiene un sitio para ti.</h2>
          <p className="mt-3 max-w-md text-sm leading-6 text-white/85">Encuentra tu playa ideal y guarda tus favoritas para volver cuando quieras.</p>
        </div>
      </section>

      <section className="flex items-center justify-center px-6 py-8 sm:px-10 lg:px-12 lg:py-10">
        <div className="w-full max-w-md">
          <p className="mb-2 text-sm font-semibold text-primary">Bienvenido a Jable</p>
          <h3 className="font-serif text-3xl text-foreground" id="auth-title">{mode === "signin" ? "Qué bueno verte" : "Crea tu cuenta"}</h3>
          <p className="mt-2 text-sm leading-6 text-muted">
            {mode === "signin" ? "Accede para guardar tus playas favoritas." : "Un perfil para tener tus playas siempre a mano."}
          </p>

          <form className="mt-8 space-y-4" onSubmit={handleSubmit}>
            {mode === "signup" && (
              <label className="block text-sm font-medium">
                Nombre
                <input
                  autoComplete="name"
                  className="mt-1.5 block min-h-12 w-full rounded-lg border border-sand bg-white px-4 text-base outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15"
                  maxLength={80}
                  minLength={2}
                  onChange={(event) => setName(event.target.value)}
                  required
                  value={name}
                />
              </label>
            )}
            <label className="block text-sm font-medium">
              Correo electrónico
              <input
                autoComplete="email"
                className="mt-1.5 block min-h-12 w-full rounded-lg border border-sand bg-white px-4 text-base outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15"
                onChange={(event) => setEmail(event.target.value)}
                required
                type="email"
                value={email}
              />
            </label>
            <label className="block text-sm font-medium">
              Contraseña
              <input
                autoComplete={mode === "signin" ? "current-password" : "new-password"}
                className="mt-1.5 block min-h-12 w-full rounded-lg border border-sand bg-white px-4 text-base outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15"
                minLength={8}
                onChange={(event) => setPassword(event.target.value)}
                required
                type="password"
                value={password}
              />
              {mode === "signup" && <span className="mt-1 block text-xs text-muted">Al menos 8 caracteres</span>}
            </label>
            {mode === "signup" && (
              <label className="block text-sm font-medium">
                Repite la contraseña
                <input
                  autoComplete="new-password"
                  className="mt-1.5 block min-h-12 w-full rounded-lg border border-sand bg-white px-4 text-base outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15"
                  onChange={(event) => setConfirmation(event.target.value)}
                  required
                  type="password"
                  value={confirmation}
                />
              </label>
            )}

            {error && <p className="rounded-md border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger" role="alert">{error}</p>}
            <button
              className="min-h-12 w-full rounded-lg bg-primary px-4 font-semibold text-white transition hover:bg-primary-dark disabled:cursor-wait disabled:opacity-60"
              disabled={isSubmitting}
              type="submit"
            >
              {isSubmitting ? "Un momento…" : mode === "signin" ? "Iniciar sesión" : "Crear cuenta"}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-muted">
            {mode === "signin" ? "¿Aún no tienes cuenta?" : "¿Ya tienes una cuenta?"}{" "}
            <button className="font-semibold text-primary hover:underline" onClick={() => changeMode(mode === "signin" ? "signup" : "signin")} type="button">
              {mode === "signin" ? "Regístrate" : "Inicia sesión"}
            </button>
          </p>
        </div>
      </section>
      </main>
    </div>
  );
}