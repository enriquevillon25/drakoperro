import { useEffect, useId, useState } from 'react';
import type { FormEvent } from 'react';
import { Button, Notice } from '../../../shared/ui/controls.js';

export function useSecondsUntil(target: number | null): number {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (target === null) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [target]);
  return target === null ? 0 : Math.max(0, Math.ceil((target - now) / 1000));
}
const clock = (seconds: number) =>
  `${Math.floor(seconds / 60)
    .toString()
    .padStart(2, '0')}:${(seconds % 60).toString().padStart(2, '0')}`;

export function CodeChallenge({
  busy,
  blocked,
  resendAt,
  expiresAt,
  message,
  onSubmit,
  onResend,
}: Readonly<{
  busy: boolean;
  blocked: boolean;
  resendAt: number;
  expiresAt?: string;
  message: string;
  onSubmit: (code: string) => Promise<void>;
  onResend: () => Promise<void>;
}>) {
  const [code, setCode] = useState('');
  const id = useId();
  const resendSeconds = useSecondsUntil(resendAt);
  const expiresSeconds = useSecondsUntil(expiresAt ? Date.parse(expiresAt) : null);
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (code.length === 6 && !busy && !blocked) void onSubmit(code);
  };
  return (
    <form className="code-form" onSubmit={submit}>
      <label className="sr-only" htmlFor={id}>
        Código de 6 dígitos
      </label>
      <div className="code-entry">
        <input
          id={id}
          className="code-control"
          autoComplete="one-time-code"
          inputMode="numeric"
          pattern="[0-9]{6}"
          maxLength={6}
          required
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
          aria-describedby={`${id}-help`}
        />
        <div className="code-slots" aria-hidden="true">
          {Array.from({ length: 6 }, (_, index) => (
            <span key={index} className={index === Math.min(code.length, 5) ? 'current' : ''}>
              {code[index] ?? ''}
            </span>
          ))}
        </div>
      </div>
      <p id={`${id}-help`} className="code-expiration">
        {expiresAt
          ? `El código vence en ${clock(expiresSeconds)}`
          : 'El código caduca 10 minutos después de su envío.'}
      </p>
      {message && <Notice>{message}</Notice>}
      <Button type="submit" busy={busy} disabled={code.length !== 6 || blocked}>
        {blocked ? 'Solicita un nuevo código' : 'Verificar'}
      </Button>
      <Button
        type="button"
        variant="text"
        disabled={busy || resendSeconds > 0}
        onClick={() => {
          setCode('');
          void onResend();
        }}
      >
        {resendSeconds > 0 ? `Reenviar en ${clock(resendSeconds)}` : 'Reenviar código'}
      </Button>
    </form>
  );
}
