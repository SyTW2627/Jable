import { useEffect } from 'react';
import Mainpage from './pages/Mainpage';
import AuthPage from './pages/AuthPage';
import Welcome from './pages/Welcome';
import BeachPage from './pages/BeachPage';
import ProfilePage from './pages/ProfilePage';
import AdminPage from './pages/AdminPage';
import { Navigate, Route, Routes } from 'react-router';
import { usePreferences } from './store/preferences';
import { useSession } from './store/session';

function App() {
  const user = useSession((s) => s.user);
  const status = useSession((s) => s.status);
  const authMode = useSession((s) => s.authMode);
  const onboarded = usePreferences((s) => s.onboarded);

  // Al abrir la página se comprueba si hay sesión (y se cargan las preferencias de la cuenta)
  useEffect(() => {
    void useSession.getState().load();
  }, []);

  // Mientras se comprueba la sesión no se pinta nada: así no salta de unas preferencias a otras
  if (status === "loading") {
    return <p className="p-10 text-muted" role="status">Cargando…</p>;
  }

  // Primera visita en este navegador y sin sesión: bienvenida con los planes
  if (!onboarded && !user) return <Welcome />;

  const { openAuth, signOut, signedIn, closeAuth } = useSession.getState();
  const session = {
    user,
    onSignIn: () => openAuth("signin"),
    onSignUp: () => openAuth("signup"),
    onSignOut: () => { void signOut(); },
  };

  return (
    <>
      <Routes>
        <Route element={<Mainpage {...session} />} path="/" />
        <Route element={<BeachPage {...session} />} path="/playas/:slug" />
        <Route element={<ProfilePage {...session} />} path="/perfil/:section?" />
        <Route element={<AdminPage {...session} />} path="/admin" />
        <Route element={<AdminPage {...session} />} path="/admin/playas/:slug" />
        <Route element={<Navigate replace to="/" />} path="*" />
      </Routes>
      {authMode && (
        <AuthPage
          key={authMode}
          initialMode={authMode}
          onAuthenticated={(authenticatedUser, mode) => { void signedIn(authenticatedUser, mode === "signup"); }}
          onClose={closeAuth}
        />
      )}
    </>
  );
}

export default App;
