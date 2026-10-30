export default function Header() {
  return (
    <header className="bg-gradient-to-r from-brand to-brand-light text-white px-8 md:px-12 py-6 shadow-md w-full">
      <div className="w-full max-w-[1400px]">
        <p className="text-teal-400/80 text-3xl font-bold tracking-[0.2em] mb-1 uppercase">
          Marea · Canarias en directo
        </p>
        <h1 className="text-4xl md:text-5xl font-bold mb-5 font-serif tracking-tight">
          ¿A qué playa voy hoy?
        </h1>

        {/* Selector de Islas */}
        <div className="flex flex-wrap gap-2 mb-4">
          <button className="px-5 py-1.5 bg-white text-brand-dark rounded-full text-sm font-bold shadow-sm">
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
          <button className="flex items-center gap-1.5 px-3 py-1.5 bg-accent rounded-full text-xs font-medium hover:bg-accent-hover transition shadow-sm">
            <span className="text-sm">🏄</span> Olas para surf
          </button>
          <button className="flex items-center gap-1.5 px-3 py-1.5 bg-white/10 border border-white/5 rounded-full text-xs hover:bg-white/20 transition">
            <span className="text-sm">🌿</span> Nudismo
          </button>
          <button className="flex items-center gap-1.5 px-3 py-1.5 bg-accent rounded-full text-xs font-medium hover:bg-accent-hover transition shadow-sm">
            <span className="text-sm">♿</span> Accesible
          </button>
        </div>
      </div>
    </header>
  );
}