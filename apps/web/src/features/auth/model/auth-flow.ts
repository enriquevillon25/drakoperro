export type AuthFlow =
  | Readonly<{ kind: 'none' }>
  | Readonly<{ kind: 'email-verified' | 'password-updated' }>
  | Readonly<{
      kind: 'verification';
      email: string;
      continuationRef: string;
      challenge: Readonly<{ challengeRef: string; expiresAt: string }> | null;
      resendAt: number;
      sendFailed: boolean;
    }>
  | Readonly<{ kind: 'recovery'; email: string; recoveryRef: string; resendAt: number }>
  | Readonly<{ kind: 'reset'; email: string; resetRef: string; expiresAt: string }>;

/** Destinos internos conocidos; una URL recibida nunca se usa como redirección arbitraria. */
export function safeReturnPath(path: unknown): string {
  return typeof path === 'string' && ['/mis-perros', '/mi-cuenta'].includes(path)
    ? path
    : '/mis-perros';
}

/** Un cambio de etapa y la navegación apuntan al mismo destino, incluso durante transiciones React. */
export function authFlowPath(flow: AuthFlow, fallback: string): string {
  switch (flow.kind) {
    case 'verification':
      return '/verificar-correo';
    case 'recovery':
      return '/codigo-recuperacion';
    case 'reset':
      return '/nueva-contrasena';
    case 'email-verified':
      return '/iniciar-sesion?correo-verificado=1';
    case 'password-updated':
      return '/nueva-contrasena';
    case 'none':
      return fallback;
  }
}
