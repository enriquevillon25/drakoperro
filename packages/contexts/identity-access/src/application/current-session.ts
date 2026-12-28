import type {
  CurrentPrincipalQueryV1,
  CurrentPrincipalResultV1,
  CurrentSessionResultV1,
  IdentityAccessCommandsV1,
  SessionQueriesV1,
  SignOutResultV1,
} from '../contracts/index.js';
import type { SessionAuthorityPort } from './ports/session-authority.js';
import { readSessionView } from './session-view.js';

export type CurrentSessionAuthority = Pick<
  SessionAuthorityPort,
  'resolveCurrentSession' | 'revokeCurrentSession'
>;

/** CU-IA-09/10; RN-IA-07/08. La autoridad se vincula a la petición desde el host. */
export function createCurrentSessionApplication(
  authority: CurrentSessionAuthority,
): SessionQueriesV1 & CurrentPrincipalQueryV1 & Pick<IdentityAccessCommandsV1, 'signOut'> {
  async function restoreSession(): Promise<CurrentSessionResultV1> {
    const resolved = await authority.resolveCurrentSession();
    if (resolved.status !== 'authenticated') return { status: resolved.status };
    const session = readSessionView(resolved.session);
    return session === null ? { status: 'unavailable' } : { status: 'authenticated', session };
  }

  return {
    restoreSession,
    async resolveCurrentPrincipal(): Promise<CurrentPrincipalResultV1> {
      const resolved = await restoreSession();
      return resolved.status === 'authenticated'
        ? { status: 'authenticated', accountId: resolved.session.accountId, emailVerified: true }
        : resolved;
    },
    async signOut(): Promise<SignOutResultV1> {
      const revoked = await authority.revokeCurrentSession();
      return { status: revoked.status };
    },
  };
}
