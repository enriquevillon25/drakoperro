import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router';
import { useAuthFlow, useServices } from '../../../app/providers.js';
import { useAsyncAction } from '../../../shared/hooks/use-async-action.js';
import { AuthLayout } from '../components/AuthLayout.js';
import { CodeChallenge } from '../components/CodeChallenge.js';
import { authFlowPath } from '../model/auth-flow.js';
import { codeMessage, serviceMessage } from '../model/messages.js';

export function VerificationPage() {
  const { flow, setFlow } = useAuthFlow();
  const { auth } = useServices();
  const navigate = useNavigate();
  const { busy, execute } = useAsyncAction();
  const [message, setMessage] = useState('');
  const [blocked, setBlocked] = useState(false);
  if (flow.kind !== 'verification')
    return <Navigate to={authFlowPath(flow, '/iniciar-sesion')} replace />;
  const submit = async (code: string) => {
    if (!flow.challenge) return;
    const attempt = await execute(() =>
      auth.confirmVerification({
        continuationRef: flow.continuationRef,
        challengeRef: flow.challenge?.challengeRef ?? '',
        code,
      }),
    );
    if (attempt.status === 'discarded') return;
    if (attempt.status === 'failed') {
      setMessage(serviceMessage);
      return;
    }
    const result = attempt.value;
    if (result.status === 'verified') {
      setFlow({ kind: 'email-verified' });
      void navigate('/iniciar-sesion?correo-verificado=1', { replace: true });
      return;
    }
    setMessage(codeMessage(result));
    setBlocked(['expired', 'attempts-exhausted', 'rejected'].includes(result.status));
  };
  const resend = async () => {
    const attempt = await execute(() => auth.requestVerification(flow.continuationRef));
    if (attempt.status === 'discarded') return;
    if (attempt.status === 'failed') {
      setMessage(serviceMessage);
      return;
    }
    const result = attempt.value;
    if (result.status === 'requested') {
      setFlow({
        ...flow,
        challenge: { challengeRef: result.challengeRef, expiresAt: result.expiresAt },
        resendAt: Date.now() + 30_000,
        sendFailed: false,
      });
      setBlocked(false);
      setMessage('');
    } else {
      setFlow({ ...flow, resendAt: Date.now() + 30_000 });
      setMessage(codeMessage(result));
    }
  };
  return (
    <AuthLayout
      title="Verifica tu correo"
      description={
        <>
          {flow.sendFailed
            ? 'No pudimos confirmar el envío del código a'
            : 'Enviamos un código de seis dígitos a'}
          <br />
          <strong>{flow.email}</strong>
        </>
      }
      footer={
        <Link to="/iniciar-sesion" onClick={() => setFlow({ kind: 'none' })}>
          Volver y corregir mi correo
        </Link>
      }
    >
      <CodeChallenge
        busy={busy}
        blocked={blocked || flow.challenge === null}
        resendAt={flow.resendAt}
        {...(flow.challenge ? { expiresAt: flow.challenge.expiresAt } : {})}
        message={
          message || (flow.sendFailed ? 'Solicita un nuevo código cuando termine la espera.' : '')
        }
        onSubmit={submit}
        onResend={resend}
      />
    </AuthLayout>
  );
}
