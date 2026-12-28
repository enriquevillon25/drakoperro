import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router';
import { useAuthFlow, useServices } from '../../../app/providers.js';
import { useAsyncAction } from '../../../shared/hooks/use-async-action.js';
import { AuthLayout } from '../components/AuthLayout.js';
import { CodeChallenge } from '../components/CodeChallenge.js';
import { authFlowPath } from '../model/auth-flow.js';
import { codeMessage, serviceMessage } from '../model/messages.js';

export function RecoveryCodePage() {
  const { flow, setFlow } = useAuthFlow();
  const { auth } = useServices();
  const navigate = useNavigate();
  const { busy, execute } = useAsyncAction();
  const [message, setMessage] = useState('');
  const [blocked, setBlocked] = useState(false);
  if (flow.kind !== 'recovery')
    return <Navigate to={authFlowPath(flow, '/recuperar-contrasena')} replace />;
  const submit = async (code: string) => {
    const attempt = await execute(() => auth.confirmRecovery(flow.recoveryRef, code));
    if (attempt.status === 'discarded') return;
    if (attempt.status === 'failed') {
      setMessage(serviceMessage);
      return;
    }
    const result = attempt.value;
    if (result.status === 'reset-authorized') {
      setFlow({
        kind: 'reset',
        email: flow.email,
        resetRef: result.resetRef,
        expiresAt: result.expiresAt,
      });
      void navigate('/nueva-contrasena');
      return;
    }
    setMessage(codeMessage(result));
    setBlocked(['expired', 'attempts-exhausted', 'rejected'].includes(result.status));
  };
  const resend = async () => {
    const attempt = await execute(() => auth.requestRecovery(flow.email));
    if (attempt.status === 'discarded') return;
    if (attempt.status === 'failed' || attempt.value.status !== 'accepted') {
      setMessage(serviceMessage);
      return;
    }
    setFlow({ ...flow, recoveryRef: attempt.value.recoveryRef, resendAt: Date.now() + 30_000 });
    setBlocked(false);
    setMessage('');
  };
  return (
    <AuthLayout
      title="Código de recuperación"
      description={
        <>
          Si el correo está registrado, recibirás un código en
          <br />
          <strong>{flow.email}</strong>
        </>
      }
      footer={
        <Link to="/recuperar-contrasena" onClick={() => setFlow({ kind: 'none' })}>
          Volver y corregir mi correo
        </Link>
      }
    >
      <CodeChallenge
        busy={busy}
        blocked={blocked}
        resendAt={flow.resendAt}
        message={message}
        onSubmit={submit}
        onResend={resend}
      />
    </AuthLayout>
  );
}
