export type Surface = "SAND" | "PEBBLES" | "ROCK" | "MIXED";
export type WaterQuality = "EXCELLENT" | "GOOD" | "SUFFICIENT" | "POOR";

// Lo que devuelve GET /beaches. null = no lo sabemos
export interface Beach {
  id: number;
  name: string;
  slug: string;
  municipality: string;
  latitude: number;
  longitude: number;
  orientation: number | null;
  surface: Surface | null;
  hasLifeguard: boolean | null;
  isAccessible: boolean | null;
  calmWater: boolean | null;
  surfSpot: boolean | null;
  nudism: boolean | null;
  waterQuality: WaterQuality | null;
  hasParking: boolean | null;
  hasShowers: boolean | null;
  hasBeachBar: boolean | null;
  allowsDogs: boolean | null;
  blueFlag: boolean | null;
}
