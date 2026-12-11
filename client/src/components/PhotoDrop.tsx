import { useRef, useState, type DragEvent } from "react";
import { ImagePlus, LoaderCircle, Trash2 } from "lucide-react";
import { photoSrc, uploadPhoto } from "../api";

const TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_BYTES = 5 * 1024 * 1024; // el mismo límite que el servidor

interface PhotoDropProps {
  value: string; // photoUrl actual ("" = sin foto)
  onChange: (url: string) => void;
}

// Zona para la foto de la playa: se arrastra un archivo encima o, con un clic, se abre el explorador.
// La foto se sube en cuanto se elige; la playa la guarda al pulsar "Guardar"
export default function PhotoDrop({ value, onChange }: PhotoDropProps) {
  const input = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleFile(file: File | undefined) {
    if (!file) return;
    if (!TYPES.includes(file.type)) {
      setError("Tiene que ser una foto JPG, PNG o WebP");
      return;
    }
    if (file.size > MAX_BYTES) {
      setError("La foto puede ocupar como mucho 5 MB");
      return;
    }
    setError(null);
    setUploading(true);
    try {
      onChange(await uploadPhoto(file));
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo subir la foto");
    } finally {
      setUploading(false);
      if (input.current) input.current.value = ""; // permite volver a elegir el mismo archivo
    }
  }

  function onDrop(event: DragEvent) {
    event.preventDefault();
    setDragging(false);
    void handleFile(event.dataTransfer.files[0]);
  }

  return (
    <div>
      {value ? (
        <div className="relative overflow-hidden rounded-jable border border-line bg-sand">
          <img alt="Foto de la playa" className="h-56 w-full object-cover" src={photoSrc(value)} />
          <div className="absolute bottom-3 right-3 flex gap-2">
            <button
              className="rounded-full bg-surface px-3 py-1.5 text-sm font-bold text-primary shadow-jable-card hover:bg-ocean"
              onClick={() => input.current?.click()}
              type="button"
            >
              Cambiar foto
            </button>
            <button
              className="flex items-center gap-1 rounded-full bg-surface px-3 py-1.5 text-sm font-bold text-danger shadow-jable-card hover:bg-sand"
              onClick={() => onChange("")}
              type="button"
            >
              <Trash2 aria-hidden="true" size={14} />
              Quitar
            </button>
          </div>
        </div>
      ) : (
        <button
          className={`flex w-full flex-col items-center gap-2 rounded-jable border-2 border-dashed px-6 py-10 text-center transition ${
            dragging ? "border-primary bg-ocean/30" : "border-line bg-background hover:border-primary"
          }`}
          onClick={() => input.current?.click()}
          onDragLeave={() => setDragging(false)}
          onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
          onDrop={onDrop}
          type="button"
        >
          {uploading
            ? <LoaderCircle aria-hidden="true" className="animate-spin text-primary" size={28} />
            : <ImagePlus aria-hidden="true" className="text-primary" size={28} />}
          <span className="font-bold text-foreground">{uploading ? "Subiendo la foto…" : "Arrastra una foto aquí o haz clic para elegirla"}</span>
          <span className="text-xs text-muted">JPG, PNG o WebP, hasta 5 MB</span>
        </button>
      )}
      <input
        accept={TYPES.join(",")}
        aria-label="Elegir foto"
        className="hidden"
        onChange={(event) => { void handleFile(event.target.files?.[0]); }}
        ref={input}
        type="file"
      />
      {error && <p className="mt-2 text-sm text-danger" role="alert">{error}</p>}
    </div>
  );
}
