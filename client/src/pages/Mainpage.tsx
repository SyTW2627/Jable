import Header from '../components/Header';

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
            </div>
          </section>

          {/* Columna Derecha: Placeholder del Mapa */}
          <section className="hidden lg:flex bg-teal-50/50 border-2 border-dashed border-teal-200 rounded-3xl items-center justify-center min-h-[500px]">
            <div className="text-center text-[#0d5059] space-y-3">
              <p className="font-medium text-lg">El mapa de Leaflet irá aquí</p>
              <p className="text-sm text-gray-500">Próximamente en la siguiente rama</p>
            </div>
          </section>

        </div>
      </main>
    </div>
  );
}