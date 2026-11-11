// Datos de ejemplo hasta conectar con la API
const beaches = [
  { id: 1, name: "Las Teresitas", score: 92, reasons: "Poco viento · Agua tranquila · Calidad del agua excelente" },
  { id: 2, name: "Playa del Duque", score: 85, reasons: "Poco viento · Bandera azul · Socorrista" },
  { id: 3, name: "El Médano", score: 68, reasons: "Viento fuerte · Agua templada" },
  { id: 4, name: "Benijo", score: 61, reasons: "Oleaje alto · Nudista" },
  { id: 5, name: "El Socorro", score: 42, reasons: "Oleaje alto · Buena para surf" },
];

// Color del recuadro según la puntuación
function scoreColor(score: number) {
  if (score >= 75) return "bg-success";
  if (score >= 50) return "bg-warning";
  return "bg-danger";
}

export default function BeachRanking() {
  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-2xl font-bold text-foreground font-serif">
          Ranking en Tenerife
        </h2>
        <p className="text-sm text-muted">
          Las mejores opciones según las condiciones actuales
        </p>
      </div>

      {beaches.map((beach) => (
        <article
          key={beach.id}
          className="bg-surface rounded-jable p-4 shadow-jable-card flex items-center gap-4 hover:shadow-md transition cursor-pointer"
        >
          <div
            className={`${scoreColor(beach.score)} text-white text-xl font-bold w-16 h-16 rounded-2xl flex items-center justify-center shrink-0`}
          >
            {beach.score}
          </div>

          <div className="flex-1 min-w-0">
            <h3 className="font-bold text-foreground text-lg">{beach.name}</h3>
            <p className="text-sm text-muted">{beach.reasons}</p>
          </div>
        </article>
      ))}
    </div>
  );
}
