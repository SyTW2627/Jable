import { afterEach, describe, expect, it } from "vitest";
import { usePreferences } from "./preferences";

afterEach(() => {
  usePreferences.setState({ plans: [] });
  localStorage.clear();
});

describe("preferences store", () => {
  it("adds a plan and removes it when toggled again", () => {
    usePreferences.getState().togglePlan("calm");
    usePreferences.getState().togglePlan("surf");
    expect(usePreferences.getState().plans).toEqual(["calm", "surf"]);

    usePreferences.getState().togglePlan("calm");
    expect(usePreferences.getState().plans).toEqual(["surf"]);
  });

  it("clears every plan", () => {
    usePreferences.setState({ plans: ["calm", "kids"] });

    usePreferences.getState().clearPlans();

    expect(usePreferences.getState().plans).toEqual([]);
  });

  it("saves the chosen plans in localStorage so they survive a reload", () => {
    usePreferences.getState().togglePlan("kids");

    const saved = JSON.parse(localStorage.getItem("jable-preferencias") ?? "{}");
    expect(saved.state.plans).toEqual(["kids"]);
  });
});
