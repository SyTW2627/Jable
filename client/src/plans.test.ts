import { describe, expect, it } from "vitest";
import { preferencesFromPlans } from "./plans";
import { defaultPreferences } from "./recommender";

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
});
