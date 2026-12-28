import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, Navigate } from 'react-router';
import { useAuthFlow, useServices, useSession } from '../../../app/providers.js';
import { Button, Notice, PasswordField } from '../../../shared/ui/controls.js';
import { Icon } from '../../../shared/ui/Icon.js';
import { useAsyncAction } from '../../../shared/hooks/use-async-action.js';
import { AuthLayout } from '../components/AuthLayout.js';
import { authFlowPath } from '../model/auth-flow.js';
import { serviceMessage } from '../model/messages.js';

export function NewPasswordPage() {
  const { flow, setFlow } = useAuthFlow();
  const { auth } = useServices();
  const { store } = useSession();
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const complete = flow.kind === 'password-updated';
  const { busy, execute } = useAsyncAction();
  if (!complete && flow.kind !== 'reset')
    return <Navigate to={authFlowPath(flow, '/recuperar-contrasena')} replace />;
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (flow.kind !== 'reset') return;
    if ([...password].length < 8) {
      setMessage('La contraseña debe tener al menos ocho caracteres.');
      return;
    }
    const attempt = await execute(() => auth.resetPassword(flow.resetRef, password));
    if (attempt.status === 'discarded') return;
    setPassword('');
    if (attempt.status === 'failed') {
      setMessage(serviceMessage);
      return;
    }
    const result = attempt.value;
    if (result.status === 'password-reset') {
      setFlow({ kind: 'password-updated' });
      store.expire();
      return;
    }
    setMessage(
      result.status === 'expired' || result.status === 'rejected'
        ? 'La autorización ya no está disponible. Solicita un nuevo código.'
        : result.status === 'invalid-password'
          ? 'La contraseña debe tener al menos ocho caracteres.'
          : result.status === 'outcome-unknown'
            ? 'No pudimos confirmar el cambio. Intenta iniciar sesión con la contraseña nueva antes de repetirlo.'
            : serviceMessage,
    );
  };
  if (complete)
    return (
      <AuthLayout
        title="Contraseña actualizada"
        className="success-layout"
        description="Tus sesiones anteriores se cerraron. Ya puedes volver a iniciar sesión."
        footer={
          <Link className="button button-primary" to="/iniciar-sesion">
            Iniciar sesión
          </Link>
        }
      >
        <div className="success-symbol">
          <Icon name="check" size={42} />
        </div>
      </AuthLayout>
    );
  return (
    <AuthLayout
      title="Nueva contraseña"
      description="Crea una contraseña con al menos ocho caracteres."
      back="/recuperar-contrasena"
    >
      <form
        className="auth-form new-password-form"
        onSubmit={(event) => {
          void submit(event);
        }}
      >
        <PasswordField
          label="Nueva contraseña"
          name="newPassword"
          autoComplete="new-password"
          placeholder="Mínimo 8 caracteres"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <p className="support-note">
          Al recuperar la contraseña, se cerrarán tus sesiones anteriores.
        </p>
        {message && <Notice>{message}</Notice>}
        <Button busy={busy}>Cambiar contraseña</Button>
        {message && (
          <Link className="text-link" to="/recuperar-contrasena">
            Solicitar otro código
          </Link>
        )}
      </form>
    </AuthLayout>
  );
}
