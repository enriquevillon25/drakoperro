import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  createCurrentSessionApplication,
  createPasswordSignIn,
} from '@drako/identity-access/application';
import type { PasswordSignInDependencies } from '@drako/identity-access/application';
import type {
  PasswordSignInRequestV1,
  SignInResultV1,
  SignOutResultV1,
} from '@drako/identity-access/contracts';
import { PostgresSessionStore } from '@drako/identity-access/infrastructure';
import type { Pool } from 'pg';

const cookieName = '__Host-drako-session';
const cookieAttributes = 'Path=/; Secure; HttpOnly; SameSite=Lax';

export interface WebAuthenticationConfiguration extends Pick<
  PasswordSignInDependencies,
  'credentials' | 'continuations'
> {
  readonly origin: string;
  readonly lifetimeSeconds: number;
  readonly additionalOrigins?: readonly string[];
}

export class WebAuthentication {
  private readonly origins: ReadonlySet<string>;
  private readonly sessions: PostgresSessionStore;

  constructor(
    pool: Pool,
    private readonly configuration: WebAuthenticationConfiguration,
  ) {
    this.origins = new Set(
      [configuration.origin, ...(configuration.additionalOrigins ?? [])].map((origin) => {
        const url = new URL(origin);
        if (
          url.protocol !== 'https:' ||
          url.href !== url.origin + '/' ||
          url.hostname.includes('*')
        )
          throw new Error(
            'La autenticación web requiere orígenes HTTPS explícitos sin ruta ni credenciales.',
          );
        return url.origin;
      }),
    );
    this.sessions = new PostgresSessionStore(pool, configuration.lifetimeSeconds);
  }

  permitsRequest(request: IncomingMessage): boolean {
    return (
      request.method === 'GET' ||
      request.method === 'HEAD' ||
      request.method === 'OPTIONS' ||
      (request.headers.origin !== undefined && this.origins.has(request.headers.origin))
    );
  }

  currentSession(request: IncomingMessage) {
    return createCurrentSessionApplication(this.sessions.forRequest(readSessionCookie(request)));
  }

  async signIn(
    request: IncomingMessage,
    response: ServerResponse,
    input: PasswordSignInRequestV1,
  ): Promise<SignInResultV1> {
    let cookie: string | undefined;
    const sessions = this.sessions.forRequest(
      readSessionCookie(request),
      ({ value, expiresAt }) => {
        // Prepara la cookie sin publicar nada hasta que el caso de uso confirme el alta de sesión.
        cookie = `${cookieName}=${value}; ${cookieAttributes}; Expires=${expiresAt.toUTCString()}`;
      },
    );
    const { credentials, continuations } = this.configuration;
    const command = createPasswordSignIn({ credentials, continuations, sessions });
    const result = await command
      .signInWithPassword(input)
      .catch(() => ({ status: 'unavailable' as const }));
    if (result.status === 'authenticated') {
      if (cookie === undefined) return { status: 'unavailable' };
      response.appendHeader('Set-Cookie', cookie);
    }
    return result;
  }

  async signOut(request: IncomingMessage, response: ServerResponse): Promise<SignOutResultV1> {
    const result = await this.currentSession(request).signOut();
    if (result.status === 'signed-out') {
      response.appendHeader('Set-Cookie', `${cookieName}=; ${cookieAttributes}; Max-Age=0`);
    }
    return result;
  }
}

function readSessionCookie(request: IncomingMessage): string | null {
  const cookies = request.headers.cookie?.split(';') ?? [];
  const prefix = cookieName + '=';
  const matches = cookies
    .map((cookie) => cookie.trim())
    .filter((cookie) => cookie.startsWith(prefix));
  const [cookie] = matches;
  return matches.length === 1 && cookie !== undefined ? cookie.slice(prefix.length) : null;
}
