import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { useAuthFlow, useServices } from '../../../app/providers.js';
import { Button, Field, Notice } from '../../../shared/ui/controls.js';
import { Icon } from '../../../shared/ui/Icon.js';
import { useAsyncAction } from '../../../shared/hooks/use-async-action.js';
import { AuthLayout } from '../components/AuthLayout.js';
import { serviceMessage } from '../model/messages.js';

export function RecoveryPage() {
  const { auth } = useServices();
  const { setFlow } = useAuthFlow();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const { busy, execute } = useAsyncAction();
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setMessage('');
    const attempt = await execute(() => auth.requestRecovery(email));
    if (attempt.status === 'discarded') return;
    if (attempt.status === 'failed' || attempt.value.status !== 'accepted') {
      setMessage(serviceMessage);
      return;
    }
    setFlow({
      kind: 'recovery',
      email,
      recoveryRef: attempt.value.recoveryRef,
      resendAt: Date.now() + 30_000,
    });
    void navigate('/codigo-recuperacion');
  };
  return (
    <AuthLayout
      title="Recupera tu contraseña"
      description="Te enviaremos un código a tu correo electrónico para recuperar el acceso."
      footer={<Link to="/iniciar-sesion">Volver a iniciar sesión</Link>}
    >
      <div className="recovery-symbol">
        <Icon name="mail" size={36} />
      </div>
      <form
        className="auth-form recovery-form"
        onSubmit={(event) => {
          void submit(event);
        }}
      >
        <Field
          label="Correo electrónico"
          type="email"
          name="email"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          icon="mail"
          placeholder="correo@ejemplo.com"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        {message && <Notice>{message}</Notice>}
        <Button busy={busy}>Enviar código</Button>
      </form>
    </AuthLayout>
  );
}
