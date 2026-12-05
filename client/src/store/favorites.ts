import { create } from "zustand";
import { getFavorites, removeFavorite, saveFavorite } from "../api";

interface FavoritesState {
  slugs: string[]; // playas favoritas de la cuenta (vacío sin sesión)
  error: string | null;
  load: () => Promise<void>;
  clear: () => void;
  toggle: (slug: string) => Promise<void>;
}

// Favoritas de la cuenta. Solo existen con sesión: las carga el store de sesión al entrar
export const useFavorites = create<FavoritesState>((set, get) => ({
  slugs: [],
  error: null,

  load: async () => set({ slugs: await getFavorites(), error: null }),
  clear: () => set({ slugs: [], error: null }),

  // Se marca al momento (actualización optimista) y, si el servidor falla, se deshace
  toggle: async (slug) => {
    const before = get().slugs;
    const isFavorite = before.includes(slug);
    set({ slugs: isFavorite ? before.filter((s) => s !== slug) : [slug, ...before], error: null });
    try {
      await (isFavorite ? removeFavorite(slug) : saveFavorite(slug));
    } catch {
      set({ slugs: before, error: "No se pudo actualizar tus favoritas" });
    }
  },
}));
