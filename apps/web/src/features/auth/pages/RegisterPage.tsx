import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import type { RegistrationPolicyV1 } from '@drako/identity-access/contracts';
import { useAuthFlow, useServices } from '../../../app/providers.js';
import { Button, Field, Notice, PasswordField } from '../../../shared/ui/controls.js';
import { useAsyncAction } from '../../../shared/hooks/use-async-action.js';
import { AuthLayout, SocialAccess } from '../components/AuthLayout.js';
import { serviceMessage } from '../model/messages.js';

type PolicyState =
  | Readonly<{ status: 'loading' | 'unavailable' }>
  | Readonly<{ status: 'ready'; policy: RegistrationPolicyV1 }>;
export function RegisterPage() {
  const { auth } = useServices();
  const { setFlow } = useAuthFlow();
  const navigate = useNavigate();
  const [policy, setPolicy] = useState<PolicyState>({ status: 'loading' });
  const [retry, setRetry] = useState(0);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [accepted, setAccepted] = useState(false);
  const [message, setMessage] = useState('');
  const { busy, execute } = useAsyncAction();
  useEffect(() => {
    const controller = new AbortController();
    void auth
      .registrationPolicy(controller.signal)
      .then((value) => {
        if (!controller.signal.aborted) setPolicy({ status: 'ready', policy: value });
      })
      .catch(() => {
        if (!controller.signal.aborted) setPolicy({ status: 'unavailable' });
      });
    return () => controller.abort();
  }, [auth, retry]);
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (policy.status !== 'ready') return;
    setMessage('');
    if ([...password].length < 8) {
      setMessage('La contraseña debe tener al menos ocho caracteres.');
      return;
    }
    const attempt = await execute(async () => {
      const result = await auth.register({
        email,
        password,
        firstName,
        lastName,
        consent: { ...policy.policy, termsAccepted: accepted, privacyAcknowledged: accepted },
      });
      const issued =
        result.status === 'requires-email-verification'
          ? await auth.requestVerification(result.continuation.continuationRef).catch(() => null)
          : null;
      return { result, issued };
    });
    if (attempt.status === 'discarded') return;
    setPassword('');
    if (attempt.status === 'failed') {
      setMessage(serviceMessage);
      return;
    }
    const { result, issued } = attempt.value;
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
    if (result.status === 'email-unavailable')
      setMessage('Ese correo ya está registrado. Inicia sesión o recupera tu contraseña.');
    else if (result.status === 'outcome-unknown')
      setMessage(
        'No pudimos confirmar el registro. Intenta iniciar sesión con tus datos antes de volver a crear la cuenta.',
      );
    else if (result.status === 'invalid-input')
      setMessage(
        result.field === 'owner-name'
          ? 'Completa tu nombre y apellidos.'
          : result.field === 'consent'
            ? 'Revisa la aceptación de términos y privacidad.'
            : result.field === 'password'
              ? 'La contraseña debe tener al menos ocho caracteres.'
              : 'Revisa tu correo electrónico.',
      );
    else setMessage(serviceMessage);
  };
  return (
    <AuthLayout
      title="Crea tu cuenta"
      description="Aquí comienza una nueva historia."
      back="/"
      footer={<Link to="/iniciar-sesion">Ya tengo cuenta</Link>}
    >
      {policy.status === 'unavailable' && (
        <Notice tone="info">
          El registro no está disponible en este momento. Puedes iniciar sesión si ya tienes cuenta.
          <Button
            type="button"
            variant="text"
            onClick={() => {
              setPolicy({ status: 'loading' });
              setRetry(retry + 1);
            }}
          >
            Volver a comprobar
          </Button>
        </Notice>
      )}
      <form
        className="auth-form register-form"
        onSubmit={(event) => {
          void submit(event);
        }}
      >
        <div className="field-grid">
          <Field
            label="Nombre"
            name="firstName"
            autoComplete="given-name"
            required
            value={firstName}
            onChange={(e) => setFirstName(e.target.value)}
          />
          <Field
            label="Apellidos"
            name="lastName"
            autoComplete="family-name"
            required
            value={lastName}
            onChange={(e) => setLastName(e.target.value)}
          />
        </div>
        <Field
          label="Correo electrónico"
          type="email"
          name="email"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          placeholder="correo@ejemplo.com"
          icon="mail"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <PasswordField
          name="password"
          autoComplete="new-password"
          required
          placeholder="Mínimo 8 caracteres"
          hint="No necesitas añadir mayúsculas o símbolos."
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <label className="checkbox-label">
          <input
            type="checkbox"
            checked={accepted}
            required
            disabled={policy.status !== 'ready'}
            onChange={(e) => setAccepted(e.target.checked)}
          />
          <span>Acepto los términos y conozco la política de privacidad.</span>
        </label>
        {message && <Notice>{message}</Notice>}
        <Button busy={busy} disabled={policy.status !== 'ready' || !accepted}>
          {policy.status === 'loading' ? 'Preparando registro…' : 'Crear cuenta'}
        </Button>
      </form>
      <SocialAccess />
    </AuthLayout>
  );
}
