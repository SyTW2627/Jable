import { useMemo } from "react";
import { rankBeaches } from "../recommender";
import { useBeaches } from "./beaches";
import { useEffectivePreferences } from "./preferences";

// Ranking de las playas con las preferencias actuales (las de la cuenta si hay sesión).
// Lo usan el listado y el mapa, así los dos muestran siempre el mismo orden.
export function useRanking() {
  const beaches = useBeaches((s) => s.beaches);
  const preferences = useEffectivePreferences();
  return useMemo(() => rankBeaches(beaches, preferences), [beaches, preferences]);
}
