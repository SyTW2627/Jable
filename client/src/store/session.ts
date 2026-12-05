import { create } from "zustand";
import { getCurrentUser, signOut as apiSignOut, type AuthUser } from "../auth";
import { useFavorites } from "./favorites";
import { usePreferences } from "./preferences";

type AuthMode = "signin" | "signup";

interface SessionState {
  user: AuthUser | null;
  status: "loading" | "ready"; // "loading" mientras se comprueba si hay sesión al abrir la página
  authMode: AuthMode | null;   // ventana de acceso abierta (cualquier componente puede abrirla)

  load: () => Promise<void>;
  signedIn: (user: AuthUser, isNewAccount: boolean) => Promise<void>;
  signOut: () => Promise<void>;
  openAuth: (mode: AuthMode) => void;
  closeAuth: () => void;
}

// Con sesión se cargan las preferencias y las favoritas de la cuenta
async function loadAccountData() {
  await Promise.all([
    usePreferences.getState().loadAccount(),
    useFavorites.getState().load(),
  ]);
}

// Sesión del usuario (antes estaba en un useState de App). La cookie la gestiona el navegador:
// aquí solo se guarda quién es el usuario para pintar la interfaz.
export const useSession = create<SessionState>((set) => ({
  user: null,
  status: "loading",
  authMode: null,

  // Al abrir la página: ¿hay sesión? (GET /auth/me)
  load: async () => {
    try {
      set({ user: await getCurrentUser() });
      // Si fallan las preferencias o las favoritas, la sesión sigue siendo válida
      await loadAccountData().catch(() => undefined);
    } catch {
      set({ user: null }); // 401: no hay sesión
    } finally {
      set({ status: "ready" });
    }
  },

  // Tras iniciar sesión o registrarse en la ventana de acceso
  signedIn: async (user, isNewAccount) => {
    set({ user, authMode: null });
    // Cuenta nueva: empieza con las preferencias que eligió en este navegador
    if (isNewAccount) await usePreferences.getState().uploadGuest().catch(() => undefined);
    await loadAccountData().catch(() => undefined);
  },

  signOut: async () => {
    await apiSignOut().catch(() => undefined);
    set({ user: null });
    usePreferences.getState().clearAccount();
    useFavorites.getState().clear();
  },

  openAuth: (mode) => set({ authMode: mode }),
  closeAuth: () => set({ authMode: null }),
}));
