import { photoSrc } from "../api";
import type { Beach } from "../types";

// Foto con licencia libre (Wikimedia Commons o Tenerife.How) y su crédito, como pide la licencia
// (CC BY / CC BY-SA): autor enlazado a la página de origen y licencia enlazada a su texto.
// Si la playa no tiene foto, no se pinta nada.
export default function BeachPhoto({ beach, className = "" }: { beach: Beach; className?: string }) {
  if (!beach.photoUrl) return null;

  return (
    <figure className={`relative overflow-hidden bg-sand ${className}`}>
      <img alt={`Playa ${beach.name}`} className="h-full w-full object-cover" loading="lazy" src={photoSrc(beach.photoUrl)} />
      {/* Sin autor no hay crédito que mostrar (por ejemplo, una foto propia subida desde el panel) */}
      {beach.photoAuthor && (
        <figcaption className="absolute bottom-3 left-3 max-w-[90%] truncate rounded-full bg-primary-darkest/70 px-3 py-1 text-xs text-white">
          Foto:{" "}
          <a className="underline-offset-2 hover:underline" href={beach.photoSource ?? undefined} rel="noopener noreferrer" target="_blank">
            {beach.photoAuthor}
          </a>
          {beach.photoLicense && (
            <>
              {" · "}
              <a className="underline-offset-2 hover:underline" href={beach.photoLicenseUrl ?? undefined} rel="noopener noreferrer" target="_blank">
                {beach.photoLicense}
              </a>
            </>
          )}
        </figcaption>
      )}
    </figure>
  );
}
