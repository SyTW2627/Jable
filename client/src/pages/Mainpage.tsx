import Header from '../components/Header';

const MOCK_BEACHES = [
  {
    id: 1,
    name: 'Las Teresitas',
    score: 82,
    scoreColor: 'bg-emerald-500',
    wave: '0.9 m',
    wind: '8 km/h',
    temp: '25°',
    uv: 'UV 1',
    description: 'Poco viento · Agua templada · Agua de calidad excelente',
    badge: 'HOY'
  },
  {
    id: 2,
    name: 'Playa del Duque',
    score: 77,
    scoreColor: 'bg-emerald-500',
    wave: '0.9 m',
    wind: '5 km/h',
    temp: '25°',
    uv: 'UV 1',
    description: 'Poco viento · Agua templada · Agua de calidad excelente'
  },
  {
    id: 3,
    name: 'Benijo',
    score: 72,
    scoreColor: 'bg-amber-500',
    wave: '0.9 m',
    wind: '9 km/h',
    temp: '24°',
    uv: 'UV 1',
    description: 'Poco viento · Agua templada'
  }
];

export default function Mainpage() {
  return (
    <div className="min-h-screen bg-[#f8f6f0] font-sans">
      <Header />

      <main className="w-full max-w-[1400px] px-8 md:px-12 py-10">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          
          {/* Columna Izquierda: Ranking */}
          <section>
            <div className="flex justify-between items-end mb-6">
              <h2 className="text-2xl font-bold text-gray-800 font-serif">Ranking en Tenerife</h2>
              <span className="text-sm text-gray-500">Actualizado 18:35</span>
            </div>

            <div className="space-y-4">
              {MOCK_BEACHES.map((beach) => (
                <article key={beach.id} className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 flex items-center gap-4 hover:shadow-md transition cursor-pointer">
                  <div className={`${beach.scoreColor} text-white text-xl font-bold w-16 h-16 rounded-2xl flex items-center justify-center shrink-0`}>
                    {beach.score}
                  </div>
                  
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      {beach.badge && (
                        <span className="bg-orange-100 text-orange-600 text-[10px] font-bold px-2 py-0.5 rounded uppercase">
                          {beach.badge}
                        </span>
                      )}
                      <h3 className="font-bold text-gray-900 text-lg">{beach.name}</h3>
                    </div>
                    
                    <p className="text-sm text-gray-500">{beach.description}</p>
                  </div>
                </article>
              ))}
            </div>
          </section>

          {/* Columna Derecha: Placeholder del Mapa */}
          <section className="hidden lg:flex bg-teal-50/50 border-2 border-dashed border-teal-200 rounded-3xl items-center justify-center min-h-[500px]">
            <div className="text-center text-[#0d5059] space-y-3">
              <p className="font-medium text-lg">El mapa de Leaflet irá aquí</p>
            </div>
          </section>

        </div>
      </main>
    </div>
  );
}