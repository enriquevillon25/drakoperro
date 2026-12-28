import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { useAuthFlow, useServices, useSession } from '../../../app/providers.js';
import { Button, Field, Notice, PasswordField } from '../../../shared/ui/controls.js';
import { useAsyncAction } from '../../../shared/hooks/use-async-action.js';
import { AuthLayout, SocialAccess } from '../components/AuthLayout.js';
import { serviceMessage } from '../model/messages.js';

export function LoginPage() {
  const { store } = useSession();
  const { auth } = useServices();
  const { setFlow } = useAuthFlow();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const { busy, execute } = useAsyncAction();
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setMessage('');
    const attempt = await execute(async () => {
      const result = await store.signIn({ email, password });
      if (result.status === 'requires-email-verification') {
        const issued = await auth
          .requestVerification(result.continuation.continuationRef)
          .catch(() => null);
        return { result, issued };
      }
      return { result, issued: null };
    });
    if (attempt.status === 'discarded') return;
    setPassword('');
    if (attempt.status === 'failed') {
      setMessage(serviceMessage);
      return;
    }
    const { result, issued } = attempt.value;
    if (result.status === 'authenticated') {
      setFlow({ kind: 'none' });
      return;
    }
    if (result.status === 'requires-email-verification') {
      setFlow({
        kind: 'verification',
        email,
        continuationRef: result.continuation.continuationRef,
        challenge:
          issued?.status === 'requested'
            ? { challengeRef: issued.challengeRef, expiresAt: issued.expiresAt }
            : null,
        resendAt: Date.now() + 30_000,
        sendFailed: issued?.status !== 'requested',
      });
      void navigate('/verificar-correo');
      return;
    }
    setMessage(
      result.status === 'rejected'
        ? 'El correo o la contraseña no son correctos.'
        : result.status === 'requires-original-method'
          ? `Accede con el método con el que creaste tu cuenta: ${result.method === 'password' ? 'correo y contraseña' : result.method === 'google' ? 'Google' : 'Apple'}.`
          : serviceMessage,
    );
  };
  return (
    <AuthLayout
      title="Bienvenido de nuevo"
      description="Tu compañero te espera."
      back="/"
      footer={
        <Link to="/crear-cuenta">
          ¿No tienes cuenta? <strong>Crea una</strong>
        </Link>
      }
    >
      {params.has('correo-verificado') && (
        <Notice tone="success">Correo verificado. Ya puedes iniciar sesión.</Notice>
      )}
      {params.has('sesion-vencida') && (
        <Notice tone="info">Tu sesión terminó. Inicia sesión para continuar.</Notice>
      )}
      <form
        className="auth-form"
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
          onChange={(event) => setEmail(event.target.value)}
        />
        <PasswordField
          name="password"
          autoComplete="current-password"
          placeholder="Tu contraseña"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
        <Link className="forgot-link" to="/recuperar-contrasena">
          ¿Olvidaste tu contraseña?
        </Link>
        {message && <Notice>{message}</Notice>}
        <Button type="submit" busy={busy}>
          {busy ? 'Iniciando sesión…' : 'Iniciar sesión'}
        </Button>
      </form>
      <SocialAccess />
    </AuthLayout>
  );
}
