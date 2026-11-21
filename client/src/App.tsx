import { useEffect, useState } from 'react';
import Mainpage from './pages/Mainpage';
import AuthPage from './pages/AuthPage';
import Welcome from './pages/Welcome';
import { getCurrentUser, signOut, type AuthUser } from './auth';
import { usePreferences } from './store/preferences';

function App() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authMode, setAuthMode] = useState<"signin" | "signup" | null>(null);
  const onboarded = usePreferences((s) => s.onboarded);

  useEffect(() => {
    getCurrentUser()
      .then(setUser)
      .catch(() => setUser(null));
  }, []);

  async function handleSignOut() {
    await signOut().catch(() => undefined);
    setUser(null);
  }

  // Primera visita en este navegador: bienvenida con los planes
  if (!onboarded) return <Welcome />;

  return (
    <>
      <Mainpage
        user={user}
        onSignIn={() => setAuthMode("signin")}
        onSignUp={() => setAuthMode("signup")}
        onSignOut={() => { void handleSignOut(); }}
      />
      {authMode && (
        <AuthPage
          key={authMode}
          initialMode={authMode}
          onAuthenticated={(authenticatedUser) => {
            setUser(authenticatedUser);
            setAuthMode(null);
          }}
          onClose={() => setAuthMode(null)}
        />
      )}
    </>
  );
}

export default App;