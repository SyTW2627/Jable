export default function BeachDetails() {
  return (
    <div className="bg-surface rounded-jable shadow-jable-card p-5">

      <h2 className="text-xl font-bold text-foreground mb-1">
        Las Teresitas
      </h2>

      <p className="text-sm text-muted mb-4">
        San Andrés · Tenerife
      </p>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">

        {[
          { label: "Oleaje", value: "0.9 m", icon: "🌊" },
          { label: "Viento", value: "8 km/h", icon: "💨" },
          { label: "Temperatura agua", value: "24 °C", icon: "🌡️" },
          { label: "Índice UV", value: "4", icon: "☀️" },
          { label: "Periodo", value: "8 s", icon: "〰️" },
          { label: "Calidad del agua", value: "Buena", icon: "💧" },
        ].map((item) => (
          <div
            key={item.label}
            className="bg-sand rounded-lg p-3"
          >
            <p className="text-xs text-muted">
              {item.icon} {item.label}
            </p>

            <p className="font-semibold text-foreground mt-1">
              {item.value}
            </p>
          </div>
        ))}

      </div>
    </div>
  );
}