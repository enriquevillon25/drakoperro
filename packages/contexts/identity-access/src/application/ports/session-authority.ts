import type {
  CurrentSessionResultV1,
  SessionViewV1,
  SignInMethodV1,
  SignOutResultV1,
} from '../../contracts/index.js';

/** Precondición de composición futura; el booleano recibido de una UI nunca constituye esta prueba. */
export interface VerifiedAccountForSession {
  readonly accountId: string;
  readonly method: SignInMethodV1;
  readonly emailVerified: true;
  readonly credentialRevision?: string;
}

export type CreateSessionResult =
  Readonly<{ status: 'created'; session: SessionViewV1 }> | Readonly<{ status: 'unavailable' }>;

/** Puerto privado propuesto, ligado a contexto verificado; no contiene una implementación de tokens. */
export interface SessionAuthorityPort {
  /** RN-IA-02/19: correo verificado y coexistencia de sesiones de otros dispositivos. */
  createSession(account: VerifiedAccountForSession): Promise<CreateSessionResult>;
  resolveCurrentSession(): Promise<CurrentSessionResultV1>;
  /** RN-IA-08: invalidación de la sesión corriente en la autoridad, además de limpieza local. */
  revokeCurrentSession(): Promise<SignOutResultV1>;
  /** RN-IA-21: operación interna para recuperación; no es un comando cliente por AccountId arbitrario. */
  revokeAllForAccount(accountId: string): Promise<Readonly<{ status: 'revoked' | 'unavailable' }>>;
}
