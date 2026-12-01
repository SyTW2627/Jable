import { useMemo } from "react";
import { preferencesFromPlans } from "../plans";
import { rankBeaches } from "../recommender";
import { useBeaches } from "./beaches";
import { usePreferences } from "./preferences";

// Ranking de las playas con los planes elegidos. Lo usan el listado y el mapa,
// así los dos muestran siempre el mismo orden. Se recalcula solo si cambian las playas o los planes.
export function useRanking() {
  const beaches = useBeaches((s) => s.beaches);
  const plans = usePreferences((s) => s.plans);
  const extras = usePreferences((s) => s.extras);
  return useMemo(() => rankBeaches(beaches, preferencesFromPlans(plans, extras)), [beaches, plans, extras]);
}
