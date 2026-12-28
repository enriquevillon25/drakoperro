import type {
  IdentityAccessCommandsV1,
  PasswordSignInRequestV1,
  SignInResultV1,
} from '../contracts/index.js';
import type { AuthenticationProviderPort } from './ports/authentication-provider.js';
import type { EmailVerificationContinuations } from './ports/email-verification-continuations.js';
import type { SessionAuthorityPort } from './ports/session-authority.js';
import { readSessionView } from './session-view.js';

export interface PasswordSignInDependencies {
  readonly credentials: Pick<AuthenticationProviderPort, 'verifyPassword'>;
  readonly sessions: Pick<SessionAuthorityPort, 'createSession'>;
  readonly continuations: EmailVerificationContinuations;
}

/** CU-IA-06; RN-IA-02/19/20. Solo evidencia elegible puede emitir una sesión. */
export function createPasswordSignIn({
  credentials,
  sessions,
  continuations,
}: PasswordSignInDependencies): Pick<IdentityAccessCommandsV1, 'signInWithPassword'> {
  return {
    async signInWithPassword(request: PasswordSignInRequestV1): Promise<SignInResultV1> {
      const evidence = await credentials.verifyPassword({
        email: request.email,
        password: request.password,
      });
      if (evidence.status === 'unavailable') return { status: 'unavailable' };
      // El método original solo se podrá publicar cuando exista una política de divulgación segura.
      if (evidence.status !== 'accepted' || evidence.account.method !== 'password') {
        return { status: 'rejected' };
      }
      const { accountId, emailVerification } = evidence.account;
      if (accountId.trim().length === 0) return { status: 'unavailable' };
      if (emailVerification !== 'verified') {
        const continuation = await continuations.createForAccount(accountId);
        if (continuation.status !== 'created' || continuation.continuationRef.trim().length === 0) {
          return { status: 'unavailable' };
        }
        return {
          status: 'requires-email-verification',
          continuation: {
            purpose: 'email-verification',
            continuationRef: continuation.continuationRef,
          },
        };
      }
      const created = await sessions.createSession({
        accountId,
        method: 'password',
        emailVerified: true,
        ...(evidence.account.credentialRevision === undefined
          ? {}
          : { credentialRevision: evidence.account.credentialRevision }),
      });
      if (created.status !== 'created') return { status: 'unavailable' };
      const session = readSessionView(created.session);
      if (session === null || session.accountId !== accountId) return { status: 'unavailable' };
      return { status: 'authenticated', session };
    },
  };
}
