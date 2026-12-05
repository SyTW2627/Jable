import { afterEach, describe, expect, it, vi } from "vitest";
import { useBeaches } from "../../src/store/beaches";
import type { Beach } from "../../src/types";

const beach: Beach = {
  id: 1,
  name: "Playa de ejemplo",
  slug: "playa-ejemplo",
  municipality: "Adeje",
  latitude: 28.1,
  longitude: -16.7,
  orientation: null,
  surface: "SAND",
  hasLifeguard: true,
  isAccessible: null,
  calmWater: true,
  surfSpot: false,
  nudism: false,
  waterQuality: "GOOD",
  hasParking: null,
  hasShowers: true,
  hasBeachBar: false,
  allowsDogs: null,
  blueFlag: true,
  photoUrl: null,
  photoAuthor: null,
  photoLicense: null,
  photoLicenseUrl: null,
  photoSource: null,
  current: null,
  reports: [],
};

afterEach(() => {
  vi.unstubAllGlobals();
  useBeaches.setState({
    beaches: [],
    selected: null,
    hovered: null,
    loading: false,
    error: null,
  });
});

describe("beaches store", () => {
  it("loads beaches and clears the previous error", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(
      new Response(JSON.stringify([beach]), { status: 200 }),
    ));
    useBeaches.setState({ error: "Error anterior" });

    await useBeaches.getState().fetchBeaches();

    expect(useBeaches.getState()).toMatchObject({
      beaches: [beach],
      loading: false,
      error: null,
    });
  });

  it("stores an error when the API responds unsuccessfully or the request fails", async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response("", { status: 500 }))
      .mockRejectedValueOnce(new Error("network error"));
    vi.stubGlobal("fetch", fetchMock);

    await useBeaches.getState().fetchBeaches();
    expect(useBeaches.getState()).toMatchObject({
      loading: false,
      error: "No se pudieron cargar las playas",
    });

    await useBeaches.getState().fetchBeaches();
    expect(useBeaches.getState()).toMatchObject({
      loading: false,
      error: "No se pudieron cargar las playas",
    });
  });

  it("selects a beach by slug and clears the selection for an unknown slug", () => {
    useBeaches.setState({ beaches: [beach] });

    useBeaches.getState().select(beach.slug);
    expect(useBeaches.getState().selected).toEqual(beach);

    useBeaches.getState().select("not-found");
    expect(useBeaches.getState().selected).toBeNull();
  });

  it("updates the currently hovered slug", () => {
    useBeaches.getState().hover(beach.slug);
    expect(useBeaches.getState().hovered).toBe(beach.slug);

    useBeaches.getState().hover(null);
    expect(useBeaches.getState().hovered).toBeNull();
  });
});
