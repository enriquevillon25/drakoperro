import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Link, Route, Routes, useLocation } from 'react-router';
import { AppProviders } from './providers.js';
import type { WebServices } from './services.js';
import { GuestRoute, RequireSession } from './route-guards.js';
import { AppErrorBoundary } from './AppErrorBoundary.js';
import { LoadingScreen } from '../shared/ui/controls.js';
import { WelcomePage } from '../features/auth/pages/WelcomePage.js';
const LoginPage = lazy(() =>
  import('../features/auth/pages/LoginPage.js').then((module) => ({ default: module.LoginPage })),
);
const RegisterPage = lazy(() =>
  import('../features/auth/pages/RegisterPage.js').then((module) => ({
    default: module.RegisterPage,
  })),
);
const VerificationPage = lazy(() =>
  import('../features/auth/pages/VerificationPage.js').then((module) => ({
    default: module.VerificationPage,
  })),
);
const RecoveryPage = lazy(() =>
  import('../features/auth/pages/RecoveryPage.js').then((module) => ({
    default: module.RecoveryPage,
  })),
);
const RecoveryCodePage = lazy(() =>
  import('../features/auth/pages/RecoveryCodePage.js').then((module) => ({
    default: module.RecoveryCodePage,
  })),
);
const NewPasswordPage = lazy(() =>
  import('../features/auth/pages/NewPasswordPage.js').then((module) => ({
    default: module.NewPasswordPage,
  })),
);
const MyDogsPage = lazy(() =>
  import('../features/dogs/pages/MyDogsPage.js').then((module) => ({ default: module.MyDogsPage })),
);
const AccountPage = lazy(() =>
  import('../features/account/pages/AccountPage.js').then((module) => ({
    default: module.AccountPage,
  })),
);

function RouteFocus() {
  const { pathname } = useLocation();
  useEffect(() => {
    const titles: Readonly<Record<string, string>> = {
      '/': 'Toda una vida juntos',
      '/iniciar-sesion': 'Iniciar sesión',
      '/crear-cuenta': 'Crear cuenta',
      '/verificar-correo': 'Verificar correo',
      '/recuperar-contrasena': 'Recuperar contraseña',
      '/codigo-recuperacion': 'Código de recuperación',
      '/nueva-contrasena': 'Nueva contraseña',
      '/mis-perros': 'Mis perros',
      '/mi-cuenta': 'Mi cuenta',
    };
    document.title = `${titles[pathname] ?? 'Página no encontrada'} · Drako`;
    window.scrollTo(0, 0);
    const heading = document.querySelector('h1');
    if (heading) {
      if (document.activeElement === document.body) heading.focus();
    }
  }, [pathname]);
  return null;
}

export function App({ services }: Readonly<{ services: WebServices }>) {
  return (
    <AppProviders services={services}>
      <BrowserRouter>
        <RouteFocus />
        <AppErrorBoundary>
          <Suspense fallback={<LoadingScreen />}>
            <Routes>
              <Route element={<GuestRoute />}>
                <Route path="/" element={<WelcomePage />} />
                <Route path="/iniciar-sesion" element={<LoginPage />} />
                <Route path="/crear-cuenta" element={<RegisterPage />} />
                <Route path="/verificar-correo" element={<VerificationPage />} />
                <Route path="/recuperar-contrasena" element={<RecoveryPage />} />
                <Route path="/codigo-recuperacion" element={<RecoveryCodePage />} />
                <Route path="/nueva-contrasena" element={<NewPasswordPage />} />
              </Route>
              <Route element={<RequireSession />}>
                <Route path="/mis-perros" element={<MyDogsPage />} />
                <Route path="/mi-cuenta" element={<AccountPage />} />
              </Route>
              <Route
                path="*"
                element={
                  <main className="center-state">
                    <h1 tabIndex={-1}>No encontramos esta página</h1>
                    <Link className="button button-primary" to="/">
                      Volver al inicio
                    </Link>
                  </main>
                }
              />
            </Routes>
          </Suspense>
        </AppErrorBoundary>
      </BrowserRouter>
    </AppProviders>
  );
}
