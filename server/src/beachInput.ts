// Validación de los datos de una playa que llegan del panel de administración.
// Como en el resto del servidor, sin librerías: una lista de campos y un if por tipo.
import type { Island, Surface, WaterQuality } from "./generated/prisma/client.js";

export const ISLANDS: Island[] = [
  "TENERIFE", "GRAN_CANARIA", "LANZAROTE", "FUERTEVENTURA", "LA_PALMA", "LA_GOMERA", "EL_HIERRO", "LA_GRACIOSA",
];
const SURFACES: Surface[] = ["SAND", "PEBBLES", "ROCK", "MIXED"];
const WATER_QUALITIES: WaterQuality[] = ["EXCELLENT", "GOOD", "SUFFICIENT", "POOR"];

// Rectángulo que contiene todas las islas: evita coordenadas cambiadas de signo o de orden
const CANARIAS = { minLat: 27.5, maxLat: 29.5, minLon: -18.3, maxLon: -13.3 };

// Tipo de cada campo que se puede enviar. Las características admiten null ("no lo sabemos")
const fieldTypes = {
  name: "text",
  municipality: "text",
  osmId: "osmId",
  island: "island",
  latitude: "latitude",
  longitude: "longitude",
  marineLatitude: "optionalLatitude",
  marineLongitude: "optionalLongitude",
  orientation: "orientation",
  surface: "surface",
  waterQuality: "waterQuality",
  hasLifeguard: "boolean",
  isAccessible: "boolean",
  calmWater: "boolean",
  surfSpot: "boolean",
  nudism: "boolean",
  hasParking: "boolean",
  hasShowers: "boolean",
  hasBeachBar: "boolean",
  allowsDogs: "boolean",
  blueFlag: "boolean",
  photoUrl: "photoUrl",
  photoAuthor: "optionalText",
  photoLicense: "optionalText",
  photoLicenseUrl: "url",
  photoSource: "url",
} as const;

type Field = keyof typeof fieldTypes;
export type BeachInput = Partial<Record<Field, unknown>>;

// Obligatorios al crear una playa (el resto, si no llega, queda en null)
const REQUIRED: Field[] = ["name", "municipality", "latitude", "longitude"];
const MAX_TEXT = 120;

const labels: Record<Field, string> = {
  name: "El nombre", municipality: "El municipio", osmId: "El identificador de OpenStreetMap", island: "La isla",
  latitude: "La latitud", longitude: "La longitud", marineLatitude: "La latitud del punto de oleaje",
  marineLongitude: "La longitud del punto de oleaje", orientation: "La orientación", surface: "El tipo de arena",
  waterQuality: "La calidad del agua", hasLifeguard: "Socorrista", isAccessible: "Acceso adaptado",
  calmWater: "Agua tranquila", surfSpot: "Surf", nudism: "Nudismo", hasParking: "Aparcamiento",
  hasShowers: "Duchas", hasBeachBar: "Chiringuito", allowsDogs: "Perros", blueFlag: "Bandera azul",
  photoUrl: "La dirección de la foto", photoAuthor: "El autor de la foto", photoLicense: "La licencia de la foto",
  photoLicenseUrl: "El enlace de la licencia", photoSource: "La página de la foto",
};

const isNumber = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);
const isUrl = (value: string) => /^https?:\/\/\S+$/.test(value);

// Devuelve el valor limpio o un mensaje de error (string que empieza por el nombre del campo)
function check(field: Field, value: unknown): { value: unknown } | { error: string } {
  const label = labels[field];
  const type = fieldTypes[field];

  // Campos que admiten null: todos menos los obligatorios, la isla y el osmId
  if (value === null && !REQUIRED.includes(field) && field !== "island" && field !== "osmId") {
    return { value: null };
  }

  switch (type) {
    case "text":
    case "optionalText": {
      if (typeof value !== "string" || !value.trim()) return { error: `${label} no puede estar vacío` };
      if (value.trim().length > MAX_TEXT) return { error: `${label} puede tener como mucho ${MAX_TEXT} caracteres` };
      return { value: value.trim() };
    }
    case "osmId":
      // Como en el JSON de playas: "relation/2108892", "way/…" o "node/…"
      if (typeof value !== "string" || !/^(node|way|relation)\/\d+$/.test(value.trim())) {
        return { error: `${label} debe ser como "way/123456" (node, way o relation)` };
      }
      return { value: value.trim() };
    case "island":
      if (!ISLANDS.includes(value as Island)) return { error: `${label} no es válida` };
      return { value };
    case "latitude":
    case "optionalLatitude":
      if (!isNumber(value) || value < CANARIAS.minLat || value > CANARIAS.maxLat) {
        return { error: `${label} debe estar entre ${CANARIAS.minLat} y ${CANARIAS.maxLat} (Canarias)` };
      }
      return { value };
    case "longitude":
    case "optionalLongitude":
      if (!isNumber(value) || value < CANARIAS.minLon || value > CANARIAS.maxLon) {
        return { error: `${label} debe estar entre ${CANARIAS.minLon} y ${CANARIAS.maxLon} (Canarias)` };
      }
      return { value };
    case "orientation":
      if (!Number.isInteger(value) || (value as number) < 0 || (value as number) > 359) {
        return { error: `${label} debe ser un número entero de 0 a 359 grados` };
      }
      return { value };
    case "surface":
      if (!SURFACES.includes(value as Surface)) return { error: `${label} no es válido` };
      return { value };
    case "waterQuality":
      if (!WATER_QUALITIES.includes(value as WaterQuality)) return { error: `${label} no es válida` };
      return { value };
    case "boolean":
      if (typeof value !== "boolean") return { error: `${label}: el valor debe ser sí, no o "no lo sabemos"` };
      return { value };
    case "photoUrl":
      // Commons (https://…) o una foto propia en client/public/photos (/photos/…)
      if (typeof value !== "string" || !(isUrl(value) || /^\/photos\/\S+$/.test(value))) {
        return { error: `${label} debe empezar por https:// o /photos/` };
      }
      return { value };
    case "url":
      if (typeof value !== "string" || !isUrl(value)) return { error: `${label} debe empezar por https://` };
      return { value };
  }
}

// "Playa de El Médano" → "playa-de-el-medano" (mismo formato que los slugs del JSON)
export function slugify(name: string) {
  return name
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

// Valida el cuerpo de POST (partial = false: faltan obligatorios → error) o de PATCH (partial = true:
// solo los campos enviados). Cualquier campo fuera de la lista (id, slug, createdAt…) es un error.
export function parseBeach(body: unknown, partial: boolean):
  | { error: string }
  | { data: Record<string, unknown> } {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return { error: "Faltan los datos de la playa" };
  }
  const input = body as Record<string, unknown>;

  const unknown = Object.keys(input).find((key) => !(key in fieldTypes));
  if (unknown) return { error: `Campo no permitido: ${unknown}` };
  // El seed actualiza las playas por osmId: si cambiara, la playa quedaría duplicada en el próximo seed
  if (partial && "osmId" in input) return { error: "El identificador de OpenStreetMap no se puede cambiar" };

  if (!partial) {
    const missing = REQUIRED.find((field) => input[field] === undefined);
    if (missing) return { error: `${labels[missing]} es obligatorio` };
  }

  const data: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(input)) {
    if (value === undefined) continue;
    const result = check(key as Field, value);
    if ("error" in result) return result;
    data[key] = result.value;
  }

  // El punto de oleaje va completo o no va
  const hasMarineLat = data.marineLatitude !== undefined && data.marineLatitude !== null;
  const hasMarineLon = data.marineLongitude !== undefined && data.marineLongitude !== null;
  if ((data.marineLatitude !== undefined || data.marineLongitude !== undefined) && hasMarineLat !== hasMarineLon) {
    return { error: "El punto de oleaje necesita latitud y longitud (o ninguna de las dos)" };
  }

  if (partial && Object.keys(data).length === 0) return { error: "No hay cambios que guardar" };
  return { data };
}
