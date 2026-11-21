import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { PlanId } from "../plans";

interface PreferencesState {
  plans: PlanId[]; // planes elegidos en la cabecera
  togglePlan: (id: PlanId) => void;
  clearPlans: () => void;
}

// Los planes elegidos se guardan en localStorage (middleware persist de Zustand):
// quien vuelve a la página sin cuenta los encuentra como los dejó.
export const usePreferences = create<PreferencesState>()(
  persist(
    (set) => ({
      plans: [],
      togglePlan: (id) =>
        set((state) => ({
          plans: state.plans.includes(id) ? state.plans.filter((p) => p !== id) : [...state.plans, id],
        })),
      clearPlans: () => set({ plans: [] }),
    }),
    { name: "jable-preferencias" }, // clave en localStorage
  ),
);
