import { useState, type FormEvent } from "react";
import { X } from "lucide-react";
import { createReport } from "../api";
import { clockTime } from "../format";
import {
  choiceIcons, flagColors, JELLYFISH_LEVELS, REPORT_HOURS, reportChoices, shortName, type ReportChoice,
} from "../reports";
import { useSession } from "../store/session";
import type { Report, ReportType } from "../types";

const MAX_COMMENT = 140; // el mismo límite que el servidor

interface ReportDialogProps {
  beachName: string;
  slug: string;
  onClose: () => void;
  onPublished: (report: Report) => void;
}

// Ventana "¿Cómo está la playa?". Sin sesión, invita a crear una cuenta.
// Al publicar, dice hasta qué hora se verá el reporte (la caducidad la decide el servidor).
export default function ReportDialog({ beachName, slug, onClose, onPublished }: ReportDialogProps) {
  const user = useSession((s) => s.user);
  const [choice, setChoice] = useState<ReportChoice | null>(null);
  const [flag, setFlag] = useState<ReportType>("GREEN_FLAG");
  const [level, setLevel] = useState(1);
  const [comment, setComment] = useState("");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const [published, setPublished] = useState<Report | null>(null);
  const [openedAt] = useState(() => Date.now()); // para calcular la hora de caducidad sin leer el reloj al pintar

  function openAuth(mode: "signin" | "signup") {
    onClose();
    useSession.getState().openAuth(mode);
  }

  const type: ReportType | null = choice === "FLAG" ? flag : choice;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!type) return;
    setError("");
    setSending(true);
    try {
      const report = await createReport(slug, {
        type,
        level: type === "JELLYFISH" ? level : null,
        comment: comment.trim() || null,
      });
      setPublished(report);
      onPublished(report);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "No se pudo publicar el reporte");
    } finally {
      setSending(false);
    }
  }

  let content;
  if (!user) {
    content = (
      <div className="space-y-4">
        <h2 className="font-serif text-2xl text-foreground" id="report-title">Para reportar necesitas una cuenta</h2>
        <p className="text-muted">
          Así cada reporte tiene autor y se puede borrar o marcar como útil. Ver los reportes no necesita cuenta.
        </p>
        <div className="flex flex-wrap gap-3 pt-2">
          <button className="rounded-full bg-primary px-5 py-2.5 font-bold text-white hover:bg-primary-dark" onClick={() => openAuth("signup")} type="button">
            Crear cuenta
          </button>
          <button className="rounded-full border border-line bg-surface px-5 py-2.5 font-bold text-foreground hover:bg-sand" onClick={() => openAuth("signin")} type="button">
            Ya tengo cuenta
          </button>
          <button className="px-3 py-2.5 font-bold text-muted hover:text-foreground" onClick={onClose} type="button">
            Ahora no
          </button>
        </div>
      </div>
    );
  } else if (published) {
    content = (
      <div className="space-y-4">
        <h2 className="font-serif text-2xl text-foreground" id="report-title">Gracias por avisar</h2>
        <p className="text-foreground">
          Tu reporte se verá hasta las <strong>{clockTime(published.expiresAt)}</strong>. Después caduca solo.
        </p>
        <button className="rounded-full bg-primary px-5 py-2.5 font-bold text-white hover:bg-primary-dark" onClick={onClose} type="button">
          Cerrar
        </button>
      </div>
    );
  } else {
    // Hora a la que caducaría si se publica ahora (orientativa: la exacta la pone el servidor)
    const until = type ? clockTime(new Date(openedAt + REPORT_HOURS[type] * 3_600_000)) : null;
    content = (
      <form className="space-y-5" onSubmit={(event) => void handleSubmit(event)}>
        <div>
          <h2 className="font-serif text-2xl text-foreground" id="report-title">¿Cómo está {beachName}?</h2>
          <p className="mt-1 text-sm text-muted">Cuenta lo que ves en la orilla. Cada aviso caduca solo.</p>
        </div>

        <fieldset>
          <legend className="sr-only">Qué quieres reportar</legend>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {reportChoices.map(({ choice: option, label, hours }) => {
              const Icon = choiceIcons[option];
              const active = choice === option;
              return (
                <button
                  aria-pressed={active}
                  className={`flex flex-col items-start gap-1 rounded-jable border p-3 text-left transition ${active ? "border-coral bg-coral/10" : "border-line bg-surface hover:bg-sand"}`}
                  key={option}
                  onClick={() => setChoice(option)}
                  type="button"
                >
                  <Icon aria-hidden="true" className="text-primary" size={20} />
                  <span className="font-bold text-foreground">{label}</span>
                  <span className="text-xs text-muted">Dura {hours} h</span>
                </button>
              );
            })}
          </div>
        </fieldset>

        {choice === "FLAG" && (
          <fieldset>
            <legend className="text-sm font-bold text-foreground">Color de la bandera</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {flagColors.map((option) => (
                <button
                  aria-pressed={flag === option.type}
                  className={`rounded-full border px-4 py-1.5 font-bold ${flag === option.type ? "border-coral bg-coral/10 text-foreground" : "border-line text-muted hover:bg-sand"}`}
                  key={option.type}
                  onClick={() => setFlag(option.type)}
                  type="button"
                >
                  {option.label}
                </button>
              ))}
            </div>
          </fieldset>
        )}

        {choice === "JELLYFISH" && (
          <fieldset>
            <legend className="text-sm font-bold text-foreground">¿Cuántas?</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {JELLYFISH_LEVELS.map((label, index) => (
                <button
                  aria-pressed={level === index + 1}
                  className={`rounded-full border px-4 py-1.5 font-bold ${level === index + 1 ? "border-coral bg-coral/10 text-foreground" : "border-line text-muted hover:bg-sand"}`}
                  key={label}
                  onClick={() => setLevel(index + 1)}
                  type="button"
                >
                  {label}
                </button>
              ))}
            </div>
          </fieldset>
        )}

        <label className="block">
          <span className="text-sm font-bold text-foreground">Añade un detalle (opcional)</span>
          <textarea
            className="mt-2 block w-full resize-none rounded-jable border border-line bg-surface p-3 text-foreground outline-none focus:border-primary"
            maxLength={MAX_COMMENT}
            onChange={(event) => setComment(event.target.value)}
            placeholder="Por ejemplo: en la zona de las rocas"
            rows={2}
            value={comment}
          />
          <span className="mt-1 block text-right text-xs text-muted">{comment.length}/{MAX_COMMENT}</span>
        </label>

        {error && <p className="text-danger" role="alert">{error}</p>}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted">
            {until ? `Se publica como ${shortName(user.name)} y caduca a las ${until}.` : "Elige qué quieres reportar."}
          </p>
          <div className="flex gap-2">
            <button className="px-3 py-2.5 font-bold text-muted hover:text-foreground" onClick={onClose} type="button">
              Cancelar
            </button>
            <button
              className="rounded-full bg-primary px-5 py-2.5 font-bold text-white hover:bg-primary-dark disabled:opacity-50"
              disabled={!type || sending}
              type="submit"
            >
              {sending ? "Publicando…" : "Publicar"}
            </button>
          </div>
        </div>
      </form>
    );
  }

  return (
    <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-foreground/65 p-3 sm:p-6">
      <div
        aria-labelledby="report-title"
        aria-modal="true"
        className="relative max-h-[calc(100vh-1.5rem)] w-full max-w-2xl overflow-y-auto rounded-jable bg-background p-6 shadow-2xl sm:p-8"
        role="dialog"
      >
        <button
          aria-label="Cerrar ventana"
          className="absolute right-4 top-4 grid size-9 place-items-center rounded-full text-muted hover:bg-sand"
          onClick={onClose}
          type="button"
        >
          <X aria-hidden="true" size={20} />
        </button>
        {content}
      </div>
    </div>
  );
}
