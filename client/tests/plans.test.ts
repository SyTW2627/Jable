import { describe, expect, it } from "vitest";
import { preferencesFromPlans } from "../src/plans";
import { defaultPreferences } from "../src/recommender";

describe("preferencesFromPlans", () => {
  it("returns the default preferences when no plan is chosen", () => {
    expect(preferencesFromPlans([])).toEqual(defaultPreferences);
  });

  it("applies the presets of a plan", () => {
    expect(preferencesFromPlans(["calm"])).toEqual({
      ...defaultPreferences,
      maxWaveHeight: 0.5,
      wantsCalmWater: true,
    });
  });

  it("adds up the wishes of several plans", () => {
    const result = preferencesFromPlans(["surf", "accessible"]);

    expect(result.wantsSurf).toBe(true);
    expect(result.needsAccessible).toBe(true);
  });

  it("keeps the strictest limit when two plans set one", () => {
    const result = preferencesFromPlans(["calm", "kids"]);

    expect(result.maxWaveHeight).toBe(0.5);
    expect(result.needsLifeguard).toBe(true);
  });

  it("does not depend on the order in which plans were chosen", () => {
    expect(preferencesFromPlans(["kids", "surf"])).toEqual(preferencesFromPlans(["surf", "kids"]));
  });

  it("applies the plans on top of the user's saved preferences, keeping the strictest limit", () => {
    const saved = { ...defaultPreferences, maxWaveHeight: 0.3, maxWindSpeed: 25, needsDogs: true };

    const result = preferencesFromPlans(["calm"], saved);

    expect(result.maxWaveHeight).toBe(0.3); // el del usuario es más estricto que el del plan (0,5)
    expect(result.maxWindSpeed).toBe(25);   // el plan no pone límite de viento: se queda el del usuario
    expect(result.needsDogs).toBe(true);
    expect(result.wantsCalmWater).toBe(true);
  });
});
