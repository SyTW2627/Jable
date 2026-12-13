// Fotos subidas desde el panel de administración. Se guardan en server/uploads (fuera de git)
// con un nombre aleatorio y el servidor las sirve en /uploads/<nombre>.
import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

export const MAX_PHOTO_BYTES = 5 * 1024 * 1024; // 5 MB

// UPLOADS_DIR permite cambiar la carpeta (los tests usan una temporal). Por defecto, server/uploads:
// este archivo está en src/ (o en dist/ tras compilar), así que la carpeta está un nivel por encima
export function uploadsDir() {
  return process.env.UPLOADS_DIR ?? fileURLToPath(new URL("../uploads", import.meta.url));
}

// El tipo se decide por los primeros bytes del archivo, no por lo que diga el navegador
export function imageType(data: Buffer): "jpg" | "png" | "webp" | null {
  if (data.length >= 3 && data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff) return "jpg";
  if (data.length >= 8 && data.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "png";
  if (data.length >= 12 && data.toString("ascii", 0, 4) === "RIFF" && data.toString("ascii", 8, 12) === "WEBP") return "webp";
  return null;
}

// Guarda la imagen y devuelve su dirección pública ("/uploads/3f2a….jpg")
export async function savePhoto(data: Buffer, extension: string) {
  const dir = uploadsDir();
  await mkdir(dir, { recursive: true });
  const name = `${randomUUID()}.${extension}`;
  await writeFile(join(dir, name), data);
  return `/uploads/${name}`;
}
