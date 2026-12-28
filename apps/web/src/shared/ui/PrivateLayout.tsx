import type { ReactNode } from 'react';
import { useState } from 'react';
import { Link } from 'react-router';
import { useAuthFlow, useSession } from '../../app/providers.js';
import { useAsyncAction } from '../hooks/use-async-action.js';
import { Icon } from './Icon.js';
import { Notice } from './controls.js';

export function PrivateLayout({
  title,
  children,
  back,
}: Readonly<{ title: string; children: ReactNode; back?: string }>) {
  const { store } = useSession();
  const { setFlow } = useAuthFlow();
  const { busy, execute } = useAsyncAction();
  const [message, setMessage] = useState('');
  const signOut = async () => {
    const attempt = await execute(() => store.signOut());
    if (attempt.status === 'discarded') return;
    if (attempt.status === 'failed' || !attempt.value)
      setMessage('No pudimos cerrar la sesión. Comprueba tu conexión e inténtalo de nuevo.');
    else setFlow({ kind: 'none' });
  };
  return (
    <main className="private-layout">
      <header className="private-header">
        {back ? (
          <Link to={back} className="icon-link" aria-label="Volver">
            <Icon name="back" />
          </Link>
        ) : (
          <span className="private-mark">
            <Icon name="dog" size={25} />
          </span>
        )}
        <span>{title}</span>
        <button
          type="button"
          className="icon-link"
          disabled={busy}
          aria-label="Cerrar sesión"
          onClick={() => {
            void signOut();
          }}
        >
          <Icon name={busy ? 'loader' : 'logout'} className={busy ? 'spin' : ''} />
        </button>
      </header>
      {message && <Notice>{message}</Notice>}
      {children}
      <nav className="private-nav" aria-label="Navegación principal">
        <Link to="/mis-perros">
          <Icon name="dog" size={20} />
          <span>Mis perros</span>
        </Link>
        <Link to="/mi-cuenta">
          <Icon name="shield" size={20} />
          <span>Mi cuenta</span>
        </Link>
      </nav>
    </main>
  );
}
