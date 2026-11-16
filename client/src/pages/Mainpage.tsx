import Header from "../components/Header";
import MapView from "../components/MapView";
import BeachRanking from "../components/BeachRanking";
import BeachDetails from "../components/BeachDetails";
import { useEffect } from "react";
import { useBeaches } from "../store/beaches";
import type { AuthUser } from "../auth";

interface MainpageProps {
  user: AuthUser | null;
  onSignIn: () => void;
  onSignUp: () => void;
  onSignOut: () => void;
}

function Mainpage({ user, onSignIn, onSignUp, onSignOut }: MainpageProps) {
  const fetchBeaches = useBeaches((s) => s.fetchBeaches);

  useEffect(() => {
    fetchBeaches();
  }, [fetchBeaches]);
  return (
    <div className="min-h-screen bg-background">
      <Header user={user} onSignIn={onSignIn} onSignUp={onSignUp} onSignOut={onSignOut} />

      <main className="grid grid-cols-1 lg:grid-cols-[0.9fr_1.1fr] gap-5 p-5">

        {/* Ranking de playas */}
        <section>
          <BeachRanking />
        </section>

        {/* Mapa y detalles */}
        <section className="flex flex-col gap-4 min-w-0 lg:sticky lg:top-5 lg:self-start">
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
