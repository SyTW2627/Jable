export default function Header() {
  return (
    <header className="bg-teal-800 text-white px-8 py-10 rounded-b-2xl shadow-md">
      <div className="max-w-7xl mx-auto">
        <p className="text-teal-200 text-sm font-semibold tracking-wider mb-2">
          MAREA · CANARIAS EN DIRECTO
        </p>
        <h1 className="text-4xl md:text-5xl font-bold mb-6 font-serif">
          ¿A qué playa voy hoy?
        </h1>

        {/* Selector de Islas */}
        <div className="flex flex-wrap gap-3 mb-6">
          <button className="px-5 py-2 bg-white text-teal-900 rounded-full font-medium shadow">
            Tenerife
          </button>
          {['Gran Canaria', 'Lanzarote', 'Fuerteventura', 'La Palma', 'La Gomera', 'El Hierro'].map(isla => (
            <button key={isla} className="px-5 py-2 bg-teal-700/50 hover:bg-teal-700 transition rounded-full text-sm font-medium">
              {isla}
            </button>
          ))}
        </div>

        {/* Filtros de Preferencias */}
        <div className="flex flex-wrap gap-3">
          <button className="flex items-center gap-2 px-4 py-2 border border-teal-600 rounded-full text-sm hover:bg-teal-700 transition">
            <span>👦</span> Calma para niños
          </button>
          <button className="flex items-center gap-2 px-4 py-2 border border-teal-600 rounded-full text-sm hover:bg-teal-700 transition">
            <span>🏄</span> Olas para surf
          </button>
          <button className="flex items-center gap-2 px-4 py-2 border border-teal-600 rounded-full text-sm hover:bg-teal-700 transition">
            <span>🌿</span> Nudismo
          </button>
          <button className="flex items-center gap-2 px-4 py-2 border border-teal-600 rounded-full text-sm hover:bg-teal-700 transition">
            <span>♿</span> Accesible
          </button>
        </div>
      </div>
    </header>
  );
}