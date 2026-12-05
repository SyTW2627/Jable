import { useMemo } from "react";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { getPreferences, patchPreferences, type SavedPreferences } from "../api";
import { preferencesFromPlans, type FeatureField, type PlanId } from "../plans";
import { defaultPreferences } from "../recommender";

export const emptyPreferences: SavedPreferences = { ...defaultPreferences, plans: [] };

interface PreferencesState {
  guest: SavedPreferences;          // sin sesión: se guardan en este navegador (localStorage)
  account: SavedPreferences | null; // con sesión: las de la cuenta (servidor), en cualquier dispositivo
  onboarded: boolean;               // ya ha pasado por la bienvenida en este navegador
  error: string | null;             // último fallo al guardar en la cuenta

  togglePlan: (id: PlanId) => void;
  toggleField: (field: FeatureField) => void;
  clearPlans: () => void;
  finishOnboarding: () => void;
  saveAccount: (preferences: SavedPreferences) => Promise<void>;
  loadAccount: () => Promise<void>;
  uploadGuest: () => Promise<void>;
  clearAccount: () => void;
}

// Añade el elemento si no está y lo quita si ya estaba
function toggle<T>(list: T[], item: T) {
  return list.includes(item) ? list.filter((x) => x !== item) : [...list, item];
}

// Campos que han cambiado entre dos versiones (para enviar al servidor solo eso)
function changedFields(before: SavedPreferences, after: SavedPreferences) {
  return Object.fromEntries(
    (Object.keys(after) as (keyof SavedPreferences)[])
      .filter((key) => JSON.stringify(before[key]) !== JSON.stringify(after[key]))
      .map((key) => [key, after[key]]),
  ) as Partial<SavedPreferences>;
}

export const usePreferences = create<PreferencesState>()(
  persist(
    (set, get) => {
      // Aplica un cambio a las preferencias actuales: con sesión, en la cuenta (y se guarda en
      // el servidor); sin sesión, en las del navegador. Si el servidor falla, se deshace.
      function change(update: (current: SavedPreferences) => SavedPreferences) {
        const { account, guest } = get();
        if (!account) {
          set({ guest: update(guest) });
          return;
        }
        const next = update(account);
        set({ account: next, error: null });
        patchPreferences(changedFields(account, next)).catch(() => {
          set({ account, error: "No se pudieron guardar tus preferencias" });
        });
      }

      return {
        guest: emptyPreferences,
        account: null,
        onboarded: false,
        error: null,

        togglePlan: (id) => change((p) => ({ ...p, plans: toggle(p.plans, id) })),
        toggleField: (field) => change((p) => ({ ...p, [field]: !p[field] })),
        clearPlans: () => change((p) => ({ ...p, plans: [] })),
        finishOnboarding: () => set({ onboarded: true }),

        // Perfil → "Guardar cambios": envía solo lo que cambió y se queda con lo que responde el servidor
        saveAccount: async (preferences) => {
          const { account } = get();
          if (!account) return;
          const saved = await patchPreferences(changedFields(account, preferences));
          set({ account: saved, error: null });
        },

        // Al iniciar sesión (o al cargar la página con sesión): las de la cuenta mandan
        loadAccount: async () => {
          set({ account: await getPreferences(), error: null });
        },

        // Al registrarse: la cuenta nueva empieza con lo que eligió en este navegador
        uploadGuest: async () => {
          await patchPreferences(get().guest);
        },

        // Al cerrar sesión: vuelven las del navegador, que no se han tocado
        clearAccount: () => set({ account: null, error: null }),
      };
    },
    {
      name: "jable-preferencias", // clave en localStorage
      version: 1,
      // Solo se guarda en el navegador lo del invitado; lo de la cuenta vive en el servidor
      partialize: (state) => ({ guest: state.guest, onboarded: state.onboarded }),
      // Versión 0 (antes del perfil): { plans, extras, onboarded }. Se pasa al formato nuevo
      migrate: (stored, version) => {
        if (version >= 1) return stored as PreferencesState;
        const old = stored as { plans?: PlanId[]; extras?: string[]; onboarded?: boolean };
        const extras = old.extras ?? [];
        return {
          onboarded: old.onboarded ?? false,
          guest: {
            ...emptyPreferences,
            plans: old.plans ?? [],
            needsLifeguard: extras.includes("lifeguard"),
            wantsBlueFlag: extras.includes("blueFlag"),
            wantsBeachBar: extras.includes("beachBar"),
            wantsNudism: extras.includes("nudism"),
          },
        } as unknown as PreferencesState;
      },
    },
  ),
);

// Preferencias que se están usando ahora: las de la cuenta si hay sesión; si no, las del navegador
export function useCurrentPreferences() {
  return usePreferences((s) => s.account ?? s.guest);
}

// Lo que recibe el recomendador: las preferencias actuales con sus planes aplicados
export function useEffectivePreferences() {
  const current = useCurrentPreferences();
  return useMemo(() => preferencesFromPlans(current.plans, current), [current]);
}
