import { useEffect, useState } from 'react';
import Mainpage from './pages/Mainpage';
import AuthPage from './pages/AuthPage';
import { getCurrentUser, signOut, type AuthUser } from './auth';

function App() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authMode, setAuthMode] = useState<"signin" | "signup" | null>(null);

  useEffect(() => {
    getCurrentUser()
      .then(setUser)
      .catch(() => setUser(null));
  }, []);

  async function handleSignOut() {
    await signOut().catch(() => undefined);
    setUser(null);
  }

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