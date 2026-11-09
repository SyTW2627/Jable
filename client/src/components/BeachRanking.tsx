
const beaches = [
  { id: 1, name: "Las Teresitas", score: 92, waves: "Bajas", wind: "8 km/h" },
  { id: 2, name: "Playa del Duque", score: 85, waves: "Bajas", wind: "12 km/h" },
  { id: 3, name: "El Médano", score: 78, waves: "Altas", wind: "18 km/h" },
  { id: 4, name: "Benijo", score: 74, waves: "Altas", wind: "15 km/h" },
  { id: 5, name: "El Socorro", score: 70, waves: "Medias", wind: "10 km/h" },
];

export default function BeachRanking() {
  return (
    <div className="space-y-4">

      <div>
        <h2 className="text-2xl font-bold text-[#174F50]">
          Playas recomendadas
        </h2>
        <p className="text-sm text-gray-500">
          Las mejores opciones según las condiciones actuales
        </p>
      </div>

      {beaches.map((beach, index) => (
        <div
          key={beach.id}
          className="bg-white rounded-xl p-4 shadow-sm border border-gray-100 hover:shadow-md transition"
        >
          <div className="flex items-center gap-3">

            <div className="flex-1">
              <p className="text-xs text-gray-400">
                #{index + 1} · Tenerife
              </p>

              <h3 className="font-semibold text-[#174F50]">
                {beach.name}
              </h3>

              <p className="text-sm text-gray-500 mt-1">
                🌊 Oleaje: {beach.waves}
              </p>

              <p className="text-sm text-gray-500">
                💨 Viento: {beach.wind}
              </p>
            </div>

            <div className="text-center">
              <span className="text-2xl font-bold text-[#16866D]">
                {beach.score}
              </span>
              <p className="text-xs text-gray-400">
                Puntos
              </p>
            </div>

          </div>
        </div>
      ))}

    </div>
  );
}