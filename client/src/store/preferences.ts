import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { ExtraId, PlanId } from "../plans";

interface PreferencesState {
  plans: PlanId[];   // planes elegidos (bienvenida y cabecera)
  extras: ExtraId[]; // imprescindibles elegidos en la bienvenida
  onboarded: boolean; // ya ha pasado por la bienvenida
  togglePlan: (id: PlanId) => void;
  toggleExtra: (id: ExtraId) => void;
  clearPlans: () => void;
  finishOnboarding: () => void;
}

// Añade el elemento si no está y lo quita si ya estaba
function toggle<T>(list: T[], item: T) {
  return list.includes(item) ? list.filter((x) => x !== item) : [...list, item];
}

// Todo se guarda en localStorage (middleware persist de Zustand):
// quien vuelve a la página sin cuenta lo encuentra como lo dejó y no ve otra vez la bienvenida.
export const usePreferences = create<PreferencesState>()(
  persist(
    (set) => ({
      plans: [],
      extras: [],
      onboarded: false,
      togglePlan: (id) => set((state) => ({ plans: toggle(state.plans, id) })),
      toggleExtra: (id) => set((state) => ({ extras: toggle(state.extras, id) })),
      clearPlans: () => set({ plans: [], extras: [] }),
      finishOnboarding: () => set({ onboarded: true }),
    }),
    { name: "jable-preferencias" }, // clave en localStorage
  ),
);
