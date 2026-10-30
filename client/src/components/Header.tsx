export default function Header() {
  return (
    <header className="bg-gradient-to-r from-cyan-500 to-teal-500 text-white px-8 py-10 rounded-b-3xl shadow-xl">
      <div className="w-full max-w-7xl">
        <p className="text-cyan-100 text-sm font-bold tracking-widest mb-2 uppercase drop-shadow-sm">
          Jable
        </p>
        <h1 className="text-4xl md:text-6xl font-extrabold mb-8 font-serif drop-shadow-md">
          ¿A qué playa voy hoy?
        </h1>

        {/* Selector de Islas */}
        <div className="flex flex-wrap gap-4 mb-8">
          <button className="px-6 py-2.5 bg-white text-cyan-800 rounded-full font-bold shadow-lg transform hover:scale-105 transition-all duration-300">
            Tenerife
          </button>
          {['Gran Canaria', 'Lanzarote', 'Fuerteventura', 'La Palma', 'La Gomera', 'El Hierro'].map(isla => (
            <button key={isla} className="px-6 py-2.5 bg-white/20 hover:bg-white/30 backdrop-blur-md border border-white/30 transition-all duration-300 rounded-full text-sm font-medium hover:shadow-md">
              {isla}
            </button>
          ))}
        </div>

        {/* Filtros de Preferencias */}
        <div className="flex flex-wrap gap-3">
          <button className="flex items-center gap-2 px-5 py-2.5 bg-cyan-900/30 hover:bg-cyan-900/50 border border-cyan-300/40 backdrop-blur-md rounded-full text-sm font-medium transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lg">
            <span className="text-lg">👦</span> Calma para niños
          </button>
          <button className="flex items-center gap-2 px-5 py-2.5 bg-cyan-900/30 hover:bg-cyan-900/50 border border-cyan-300/40 backdrop-blur-md rounded-full text-sm font-medium transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lg">
            <span className="text-lg">🏄</span> Olas para surf
          </button>
          <button className="flex items-center gap-2 px-5 py-2.5 bg-cyan-900/30 hover:bg-cyan-900/50 border border-cyan-300/40 backdrop-blur-md rounded-full text-sm font-medium transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lg">
            <span className="text-lg">🌿</span> Nudismo
          </button>
          <button className="flex items-center gap-2 px-5 py-2.5 bg-cyan-900/30 hover:bg-cyan-900/50 border border-cyan-300/40 backdrop-blur-md rounded-full text-sm font-medium transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lg">
            <span className="text-lg">♿</span> Accesible
          </button>
        </div>
      </div>
    </header>
  );
}