import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { emptyPreferences, usePreferences } from "../../src/store/preferences";

// fetch falso: guarda las peticiones y responde con lo que se le pase
function stubApi(response: unknown = {}, ok = true) {
  const fetchMock = vi.fn(async () => new Response(JSON.stringify(response), { status: ok ? 200 : 500 }));
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

const sentBody = (fetchMock: ReturnType<typeof stubApi>, call = 0) =>
  JSON.parse(String((fetchMock.mock.calls[call] as unknown as [string, RequestInit])[1].body));

beforeEach(() => {
  usePreferences.setState({ guest: emptyPreferences, account: null, onboarded: false, error: null });
});

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});

describe("preferences without a session (this browser)", () => {
  it("toggles plans and features on the guest preferences without calling the API", () => {
    const fetchMock = stubApi();

    usePreferences.getState().togglePlan("calm");
    usePreferences.getState().togglePlan("surf");
    usePreferences.getState().toggleField("needsDogs");
    usePreferences.getState().togglePlan("calm");

    expect(usePreferences.getState().guest).toMatchObject({ plans: ["surf"], needsDogs: true });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("clears every plan", () => {
    usePreferences.setState({ guest: { ...emptyPreferences, plans: ["calm", "kids"] } });

    usePreferences.getState().clearPlans();

    expect(usePreferences.getState().guest.plans).toEqual([]);
  });

  it("saves only the guest preferences in localStorage, never the account ones", () => {
    usePreferences.getState().togglePlan("kids");
    usePreferences.setState({ account: { ...emptyPreferences, plans: ["surf"] } });

    const saved = JSON.parse(localStorage.getItem("jable-preferencias") ?? "{}");
    expect(saved.state.guest.plans).toEqual(["kids"]);
    expect(saved.state).not.toHaveProperty("account");
    expect(saved.version).toBe(1);
  });

  it("moves the old format ({ plans, extras }) to the new one when loading", async () => {
    localStorage.setItem("jable-preferencias", JSON.stringify({
      state: { plans: ["calm"], extras: ["lifeguard", "beachBar"], onboarded: true },
      version: 0,
    }));

    await usePreferences.persist.rehydrate();

    expect(usePreferences.getState()).toMatchObject({
      onboarded: true,
      guest: { plans: ["calm"], needsLifeguard: true, wantsBeachBar: true, wantsBlueFlag: false },
    });
  });
});

describe("preferences with a session (the account)", () => {
  const account = { ...emptyPreferences, plans: ["calm" as const], maxWaveHeight: 0.8 };

  it("loads the account preferences from the server", async () => {
    stubApi({ ...account, updatedAt: "2026-12-05T10:00:00.000Z" });

    await usePreferences.getState().loadAccount();

    expect(usePreferences.getState().account).toEqual(account); // sin updatedAt
  });

  it("changes the account, not the guest, and sends only what changed", () => {
    const fetchMock = stubApi(account);
    usePreferences.setState({ account });

    usePreferences.getState().togglePlan("surf");

    expect(usePreferences.getState().account?.plans).toEqual(["calm", "surf"]);
    expect(usePreferences.getState().guest.plans).toEqual([]);
    expect(String((fetchMock.mock.calls[0] as unknown as [string])[0])).toMatch(/\/preferences$/);
    expect(sentBody(fetchMock)).toEqual({ plans: ["calm", "surf"] });
  });

  it("undoes the change and shows an error if the server fails", async () => {
    stubApi({ error: "fallo" }, false);
    usePreferences.setState({ account });

    usePreferences.getState().toggleField("needsParking");
    expect(usePreferences.getState().account?.needsParking).toBe(true);

    await vi.waitFor(() => expect(usePreferences.getState().account).toEqual(account));
    expect(usePreferences.getState().error).toBe("No se pudieron guardar tus preferencias");
  });

  it("saves the profile changes and keeps what the server answers", async () => {
    const saved = { ...account, maxWindSpeed: 25 };
    const fetchMock = stubApi(saved);
    usePreferences.setState({ account });

    await usePreferences.getState().saveAccount({ ...account, maxWindSpeed: 25 });

    expect(sentBody(fetchMock)).toEqual({ maxWindSpeed: 25 });
    expect(usePreferences.getState().account).toEqual(saved);
  });

  it("uploads the browser preferences to a new account", async () => {
    const fetchMock = stubApi(account);
    usePreferences.setState({ guest: { ...emptyPreferences, plans: ["kids"], needsDogs: true } });

    await usePreferences.getState().uploadGuest();

    expect(sentBody(fetchMock)).toMatchObject({ plans: ["kids"], needsDogs: true });
  });

  it("goes back to the browser preferences when signing out", () => {
    usePreferences.setState({ guest: { ...emptyPreferences, plans: ["kids"] }, account });

    usePreferences.getState().clearAccount();

    expect(usePreferences.getState().account).toBeNull();
    expect(usePreferences.getState().guest.plans).toEqual(["kids"]);
  });
});
