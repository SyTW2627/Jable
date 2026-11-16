import { useEffect, useState } from 'react';
import Mainpage from './pages/Mainpage';
import AuthPage from './pages/AuthPage';
import { getCurrentUser, signOut, type AuthUser } from './auth';

function App() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isReady, setIsReady] = useState(false);
  const [isGuest, setIsGuest] = useState(false);

  useEffect(() => {
    getCurrentUser()
      .then(setUser)
      .catch(() => setUser(null))
      .finally(() => setIsReady(true));
  }, []);

  async function handleSignOut() {
    await signOut().catch(() => undefined);
    setUser(null);
    setIsGuest(false);
  }

  if (!isReady) {
    return <main className="grid min-h-screen place-items-center bg-background text-primary">Cargando Jable…</main>;
  }

  if (!user && !isGuest) {
    return <AuthPage onAuthenticated={(authenticatedUser) => { setUser(authenticatedUser); setIsGuest(false); }} onGuest={() => setIsGuest(true)} />;
  }

  return <Mainpage user={user} onSignIn={() => setIsGuest(false)} onSignOut={() => { void handleSignOut(); }} />;
}

export default App;