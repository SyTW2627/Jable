import { useEffect, useState } from "react";
import { ThumbsUp, Trash2 } from "lucide-react";
import { deleteReport, getBeachReports, toggleUseful } from "../api";
import { timeAgo, timeLeft } from "../format";
import { reportIcons, reportLabel } from "../reports";
import { useBeaches } from "../store/beaches";
import { useSession } from "../store/session";
import type { Report } from "../types";

interface BeachReportsProps {
  slug: string;
  version: number; // sube cuando se publica un reporte nuevo: hay que volver a pedirlos
}

// "Lo que cuenta la gente": reportes vigentes de la playa, del más reciente al más antiguo
export default function BeachReports({ slug, version }: BeachReportsProps) {
  const user = useSession((s) => s.user);
  // Resultado con la playa a la que pertenece (reports: null = error), como las condiciones de la ficha
  const [result, setResult] = useState<{ slug: string; reports: Report[] | null } | null>(null);
  const [error, setError] = useState("");

  // Se vuelven a pedir al cambiar de playa, al publicar uno nuevo y al iniciar o cerrar sesión
  // (con sesión, el servidor dice cuáles son tuyos y cuáles marcaste como útiles)
  useEffect(() => {
    let cancelled = false;
    getBeachReports(slug)
      .then((reports) => { if (!cancelled) setResult({ slug, reports }); })
      .catch(() => { if (!cancelled) setResult({ slug, reports: null }); });
    return () => { cancelled = true; };
  }, [slug, version, user?.id]);

  const reports = result?.slug === slug ? result.reports : [];

  function update(id: number, change: Partial<Report> | null) {
    setResult((previous) => previous && previous.reports && {
      ...previous,
      reports: change
        ? previous.reports.map((r) => (r.id === id ? { ...r, ...change } : r))
        : previous.reports.filter((r) => r.id !== id),
    });
  }

  async function handleUseful(report: Report) {
    if (!user) {
      useSession.getState().openAuth("signin");
      return;
    }
    try {
      setError("");
      update(report.id, await toggleUseful(report.id));
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "No se pudo marcar como útil");
    }
  }

  async function handleDelete(report: Report) {
    if (!window.confirm("¿Borrar este reporte?")) return;
    try {
      setError("");
      await deleteReport(report.id);
      update(report.id, null);
      void useBeaches.getState().fetchBeaches(); // el ranking deja de tenerlo en cuenta
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "No se pudo borrar el reporte");
    }
  }

  return (
    <section aria-labelledby="lo-que-cuenta">
      <div className="flex flex-wrap items-baseline gap-3">
        <h2 className="font-serif text-3xl text-foreground" id="lo-que-cuenta">Lo que cuenta la gente</h2>
        <span className="text-sm text-muted">Reportes de las últimas horas. Cada uno caduca solo.</span>
      </div>

      {error && <p className="mt-3 text-danger" role="alert">{error}</p>}

      {reports === null ? (
        <p className="mt-4 text-danger">No se pudieron cargar los reportes.</p>
      ) : reports.length === 0 ? (
        <p className="mt-4 text-muted">Nadie ha reportado nada en las últimas horas.</p>
      ) : (
        <ul className="mt-4 grid gap-4 lg:grid-cols-2">
          {reports.map((report) => {
            const { Icon, color } = reportIcons[report.type];
            const canDelete = report.mine || user?.role === "ADMIN";
            return (
              <li className="flex gap-4 rounded-jable bg-surface p-4 shadow-jable-card" key={report.id}>
                <Icon aria-hidden="true" className={`mt-0.5 shrink-0 ${color}`} size={22} />
                <div className="min-w-0 flex-1">
                  <p className="font-bold text-foreground">{reportLabel(report.type, report.level)}</p>
                  {report.comment && <p className="mt-1 text-foreground">{report.comment}</p>}
                  <p className="mt-1 text-sm text-muted">
                    {report.mine ? "Tú" : report.author}, {timeAgo(report.createdAt)}. Caduca en {timeLeft(report.expiresAt)}.
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      aria-pressed={report.votedByMe}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm font-bold transition disabled:cursor-not-allowed disabled:opacity-60 ${report.votedByMe ? "border-coral bg-coral/10 text-foreground" : "border-line text-muted hover:bg-sand"}`}
                      disabled={report.mine}
                      onClick={() => void handleUseful(report)}
                      title={report.mine ? "No puedes marcar tu propio reporte" : "Me ha servido"}
                      type="button"
                    >
                      <ThumbsUp aria-hidden="true" size={14} />
                      Útil {report.usefulCount}
                    </button>
                    {canDelete && (
                      <button
                        className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-bold text-muted hover:bg-sand hover:text-foreground"
                        onClick={() => void handleDelete(report)}
                        type="button"
                      >
                        <Trash2 aria-hidden="true" size={14} />
                        Borrar
                      </button>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
