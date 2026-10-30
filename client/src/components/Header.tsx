export default function Header() {
  return (
    // Reducimos py-10 a py-6 para que tenga menos altura.
    // Usamos w-full para que ocupe de lado a lado.
    <header className="bg-gradient-to-r from-[#0d5059] to-[#0f6c70] text-white px-8 md:px-12 py-6 shadow-md w-full">
      
      {/* max-w-[1400px] permite que se expanda más a lo ancho que el max-w-7xl anterior */}
      <div className="w-full max-w-[1400px]">
        <p className="text-teal-300/80 text-2xl font-bold tracking-[0.2em] mb-1 uppercase">
          Jable
        </p>
        <h1 className="text-4xl md:text-5xl font-bold mb-5 font-serif tracking-tight">
          ¿A qué playa voy hoy?
        </h1>

        {/* Selector de Islas */}
        <div className="flex flex-wrap gap-2 mb-4">
          <button className="px-5 py-1.5 bg-white text-teal-900 rounded-full text-sm font-bold shadow-sm">
            Tenerife
          </button>
          {['Gran Canaria', 'Lanzarote', 'Fuerteventura', 'La Palma', 'La Gomera', 'El Hierro', 'La Graciosa'].map(isla => (
            <button key={isla} className="px-4 py-1.5 bg-white/10 hover:bg-white/20 transition rounded-full text-sm font-medium text-teal-50">
              {isla}
            </button>
          ))}
        </div>

        {/* Filtros de Preferencias */}
        <div className="flex flex-wrap gap-2">
          <button className="flex items-center gap-1.5 px-3 py-1.5 bg-white/10 border border-white/5 rounded-full text-xs hover:bg-white/20 transition">
            <span className="text-sm">👦</span> Calma para niños
          </button>
          <button className="flex items-center gap-1.5 px-3 py-1.5 bg-white/10 border border-white/5 rounded-full text-xs hover:bg-white/20 transition">
            <span className="text-sm">🏄</span> Olas para surf
          </button>
          <button className="flex items-center gap-1.5 px-3 py-1.5 bg-white/10 border border-white/5 rounded-full text-xs hover:bg-white/20 transition">
            <span className="text-sm">♿</span> Accesible
          </button>
        </div>
      </div>
    </header>
  );
}