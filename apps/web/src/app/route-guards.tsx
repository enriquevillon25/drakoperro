import { Navigate, Outlet, useLocation } from 'react-router';
import { useSession } from './providers.js';
import { LoadingScreen, Button } from '../shared/ui/controls.js';
import { safeReturnPath } from '../features/auth/model/auth-flow.js';
import { Icon } from '../shared/ui/Icon.js';
import { useAsyncAction } from '../shared/hooks/use-async-action.js';

/** Protección de navegación. La autorización de datos continúa en cada endpoint del servidor. */
export function RequireSession() {
  const { state, store } = useSession();
  const location = useLocation();
  const { busy, execute } = useAsyncAction();
  if (state.status === 'checking') return <LoadingScreen />;
  if (state.status === 'unavailable')
    return (
      <main className="center-state">
        <span className="state-symbol">
          <Icon name="shield" size={30} />
        </span>
        <h1 tabIndex={-1}>No pudimos comprobar tu sesión</h1>
        <p>Comprueba tu conexión para continuar.</p>
        <Button
          busy={busy}
          onClick={() => {
            void execute(store.restore);
          }}
        >
          Reintentar
        </Button>
      </main>
    );
  if (state.status !== 'authenticated')
    return (
      <Navigate to="/iniciar-sesion" replace state={{ from: safeReturnPath(location.pathname) }} />
    );
  return (
    <div className="private-boundary" key={state.session.sessionRef}>
      <Outlet />
    </div>
  );
}

export function GuestRoute() {
  const { state } = useSession();
  const location = useLocation();
  if (state.status === 'checking') return <LoadingScreen />;
  if (state.status === 'authenticated') {
    const navigationState: unknown = location.state;
    const from =
      typeof navigationState === 'object' && navigationState !== null && 'from' in navigationState
        ? navigationState.from
        : undefined;
    return <Navigate to={safeReturnPath(from)} replace />;
  }
  return <Outlet />;
}
