import { Heart } from "lucide-react";
import { useFavorites } from "../store/favorites";
import { useSession } from "../store/session";

interface FavoriteButtonProps {
  slug: string;
  variant?: "icon" | "full"; // icono redondo (tarjetas) o botón con texto (ficha)
}

// Guardar o quitar una playa de favoritas. Las favoritas son de la cuenta:
// sin sesión, el botón abre el inicio de sesión.
export default function FavoriteButton({ slug, variant = "icon" }: FavoriteButtonProps) {
  const user = useSession((s) => s.user);
  const isFavorite = useFavorites((s) => s.slugs.includes(slug));

  function handleClick(event: React.MouseEvent) {
    event.stopPropagation(); // la tarjeta que lo contiene también reacciona al clic
    if (!user) {
      useSession.getState().openAuth("signin");
      return;
    }
    void useFavorites.getState().toggle(slug);
  }

  const heart = <Heart aria-hidden="true" className={isFavorite ? "fill-coral text-coral" : ""} size={18} />;

  if (variant === "full") {
    return (
      <button
        aria-pressed={isFavorite}
        className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-5 py-2.5 font-bold text-foreground transition hover:bg-sand"
        onClick={handleClick}
        type="button"
      >
        {heart}
        {isFavorite ? "Guardada" : "Guardar"}
      </button>
    );
  }

  return (
    <button
      aria-label={isFavorite ? "Quitar de favoritas" : "Guardar en favoritas"}
      aria-pressed={isFavorite}
      className="grid size-11 shrink-0 place-items-center rounded-full border border-line bg-surface text-foreground transition hover:bg-sand"
      onClick={handleClick}
      title={isFavorite ? "Quitar de favoritas" : "Guardar en favoritas"}
      type="button"
    >
      {heart}
    </button>
  );
}
