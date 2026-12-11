// Formulario de playa del panel de administración (lógica pura, sin React).
// En el formulario todo es texto (lo que hay en cada campo); al enviar se convierte a los tipos de la API.
// La validación completa (rangos, formatos) la hace el servidor y devuelve el motivo.
import type { AdminBeach, Island } from "./types";

export const islandLabels: Record<Island, string> = {
  TENERIFE: "Tenerife",
  GRAN_CANARIA: "Gran Canaria",
  LANZAROTE: "Lanzarote",
  FUERTEVENTURA: "Fuerteventura",
  LA_PALMA: "La Palma",
  LA_GOMERA: "La Gomera",
  EL_HIERRO: "El Hierro",
  LA_GRACIOSA: "La Graciosa",
};

// Características sí / no / "no lo sabemos" (null en la BD), en el orden en que se muestran
export const yesNoFields = [
  { field: "hasLifeguard", label: "Socorrista" },
  { field: "isAccessible", label: "Acceso adaptado" },
  { field: "blueFlag", label: "Bandera azul" },
  { field: "calmWater", label: "Agua tranquila" },
  { field: "surfSpot", label: "Buena para surf" },
  { field: "nudism", label: "Nudismo" },
  { field: "hasParking", label: "Aparcamiento" },
  { field: "hasShowers", label: "Duchas" },
  { field: "hasBeachBar", label: "Chiringuito" },
  { field: "allowsDogs", label: "Se admiten perros" },
] as const;

type YesNoField = (typeof yesNoFields)[number]["field"];
const textFields = ["name", "municipality", "osmId", "photoUrl", "photoAuthor", "photoLicense", "photoLicenseUrl", "photoSource"] as const;
const numberFields = ["latitude", "longitude", "marineLatitude", "marineLongitude", "orientation"] as const;
const optionFields = ["island", "surface", "waterQuality"] as const;

type FormField = (typeof textFields)[number] | (typeof numberFields)[number] | (typeof optionFields)[number] | YesNoField;
// "" = vacío (null) en todos los campos; en sí/no, "true" o "false"
export type BeachForm = Record<FormField, string>;

const allFields: FormField[] = [...textFields, ...numberFields, ...optionFields, ...yesNoFields.map((f) => f.field)];
const required: FormField[] = ["name", "municipality", "latitude", "longitude"];
const requiredLabels: Partial<Record<FormField, string>> = {
  name: "el nombre", municipality: "el municipio", latitude: "la latitud", longitude: "la longitud",
};

export const emptyForm: BeachForm = {
  ...(Object.fromEntries(allFields.map((field) => [field, ""])) as BeachForm),
  island: "TENERIFE",
};

// Una playa de la BD → texto de cada campo (null → "")
export function formFromBeach(beach: AdminBeach): BeachForm {
  return Object.fromEntries(
    allFields.map((field) => {
      const value = beach[field];
      return [field, value === null || value === undefined ? "" : String(value)];
    }),
  ) as BeachForm;
}

// "28,1" o "28.1" → 28.1; "" → null; texto que no es número → undefined
function parseNumber(text: string) {
  const clean = text.trim().replace(",", ".");
  if (clean === "") return null;
  const value = Number(clean);
  return Number.isFinite(value) ? value : undefined;
}

function convert(field: FormField, text: string): unknown {
  if ((numberFields as readonly string[]).includes(field)) return parseNumber(text);
  if (yesNoFields.some((f) => f.field === field)) return text === "" ? null : text === "true";
  return text.trim() === "" ? null : text.trim();
}

// Prepara el cuerpo de la petición. Al crear (sin original) se envía todo lo que tiene valor;
// al editar, solo lo que cambió respecto a la playa guardada (y nunca el osmId, que no se puede cambiar).
export function toPayload(form: BeachForm, original?: AdminBeach):
  | { error: string }
  | { data: Record<string, unknown> } {
  const missing = required.find((field) => form[field].trim() === "");
  if (missing) return { error: `Falta ${requiredLabels[missing]}` };

  const before = original ? formFromBeach(original) : null;
  const data: Record<string, unknown> = {};
  for (const field of allFields) {
    if (before && (field === "osmId" || form[field].trim() === before[field].trim())) continue;
    const value = convert(field, form[field]);
    if (value === undefined) return { error: `"${form[field]}" no es un número` };
    // Al crear, lo vacío no se envía: el servidor lo guarda como null
    if (!before && value === null) continue;
    data[field] = value;
  }
  return { data };
}

// Coordenadas con 5 decimales (~1 m), suficiente para una playa
export function roundCoordinate(value: number) {
  return String(Math.round(value * 1e5) / 1e5);
}
