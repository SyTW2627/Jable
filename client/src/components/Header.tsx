import type { AuthUser } from "../auth";

interface HeaderProps {
  user: AuthUser | null;
  onSignIn: () => void;
  onSignUp: () => void;
  onSignOut: () => void;
}

export default function Header({ user, onSignIn, onSignUp, onSignOut }: HeaderProps) {
  return (
    <header className="bg-gradient-to-r from-teal-800 to-teal-700 text-white px-8 md:px-12 py-6 shadow-md w-full">
      <div className="w-full max-w-[1400px]">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-4">
            <p className="mb-1 text-2xl font-bold uppercase tracking-[0.2em] text-ocean">
              Jable
            </p>
            {!user && (
              <div className="flex items-center gap-2">
                <button className="rounded-full border border-white/40 px-3 py-1.5 text-sm font-medium transition hover:bg-white/10" onClick={onSignIn} type="button">
                  Iniciar sesión
                </button>
                <button className="rounded-full bg-white px-3 py-1.5 text-sm font-semibold text-primary transition hover:bg-ocean" onClick={onSignUp} type="button">
                  Crear cuenta
                </button>
              </div>
            )}
          </div>
          {user ? (
            <div className="flex items-center gap-3 text-sm">
              <span className="text-teal-50">Hola, {user.name}</span>
              <button className="rounded-full border border-white/30 px-3 py-1.5 font-medium transition hover:bg-white/10" onClick={onSignOut} type="button">
                Cerrar sesión
              </button>
            </div>
          ) : null}
        </div>
        <h1 className="text-4xl md:text-5xl font-bold mb-5 font-serif tracking-tight">
          ¿A qué playa voy hoy?
        </h1>
        <div className="flex flex-wrap gap-2">
          <button className="flex items-center gap-1.5 px-3 py-1.5 bg-white/10 border border-white/5 rounded-full text-xs hover:bg-white/20 transition">
            <span className="text-sm">👦</span> Calma para niños
          </button>
          <button className="flex items-center gap-1.5 px-3 py-1.5 bg-white/10 border border-white/5 rounded-full text-xs hover:bg-white/20 transition">
            <span className="text-sm">🏄</span> Olas para surf
          </button>
          <button className="flex items-center gap-1.5 px-3 py-1.5 bg-white/10 border border-white/5 rounded-full text-xs hover:bg-white/20 transition">
            <span className="text-sm">♿</span> Accesible
          </button>
        </div>
      </div>
    </header>
  );
}
