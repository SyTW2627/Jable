import { create } from "zustand";
import type { Beach, Conditions } from "../types";

const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:3000";

// Condiciones hora a hora de una playa (desde hace 24 h hasta el final de la previsión).
// Solo las usa la ficha, así que no se guardan en el store.
export async function fetchConditions(slug: string): Promise<Conditions[]> {
  const res = await fetch(`${API_URL}/beaches/${encodeURIComponent(slug)}/conditions`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

interface BeachesState {
  beaches: Beach[];
  selected: Beach | null;
  hovered: string | null; // slug de la playa bajo el ratón en el listado
  loading: boolean;
  error: string | null;
  fetchBeaches: () => Promise<void>;
  select: (slug: string) => void;
  hover: (slug: string | null) => void;
}

export const useBeaches = create<BeachesState>((set, get) => ({
  beaches: [],
  selected: null,
  hovered: null,
  loading: false,
  error: null,

  fetchBeaches: async () => {
    set({ loading: true, error: null });
    try {
      const res = await fetch(`${API_URL}/beaches`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const beaches: Beach[] = await res.json();
      set({ beaches, loading: false });
    } catch {
      set({ error: "No se pudieron cargar las playas", loading: false });
    }
  },

  select: (slug) => {
    set({ selected: get().beaches.find((b) => b.slug === slug) ?? null });
  },

  hover: (slug) => set({ hovered: slug }),
}));
