import Header from "../components/Header";
import MapView from "../components/MapView";
import BeachRanking from "../components/BeachRanking";
import BeachDetails from "../components/BeachDetails";

function Mainpage() {
  return (
    <div className="min-h-screen bg-background">
      <Header />

      <main className="grid grid-cols-1 lg:grid-cols-[0.9fr_1.1fr] gap-5 p-5">

        {/* Ranking de playas */}
        <section>
          <BeachRanking />
        </section>

        {/* Mapa y detalles */}
        <section className="flex flex-col gap-4 min-w-0">
          <div className="h-[450px] lg:h-[550px]">
            <MapView />
          </div>

          <BeachDetails />
        </section>

      </main>
    </div>
  );
}

export default Mainpage;