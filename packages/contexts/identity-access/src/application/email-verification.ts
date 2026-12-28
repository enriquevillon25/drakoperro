import type { EmailVerificationCommandsV1 } from '../contracts/index.js';
import type {
  EmailVerificationAuthority,
  EmailVerificationDelivery,
} from './ports/email-verification.js';

export interface EmailVerificationDependencies {
  readonly authority: EmailVerificationAuthority;
  readonly delivery: EmailVerificationDelivery;
}

/** RN-IA-03/15/17/18. Los tiempos y el límite se aplican en la autoridad persistente. */
export const emailVerificationCodePolicy = Object.freeze({
  digits: 6,
  lifetimeSeconds: 600,
  retryDelaySeconds: 30,
  maxIncorrectAttempts: 5,
});

const continuationPattern = /^[A-Za-z0-9_-]{43}$/;
const challengePattern = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
const codePattern = new RegExp(`^\\d{${emailVerificationCodePolicy.digits}}$`);

export function createEmailVerification({
  authority,
  delivery,
}: EmailVerificationDependencies): EmailVerificationCommandsV1 {
  return {
    async requestCode({ continuationRef }) {
      if (!continuationPattern.test(continuationRef)) return { status: 'invalid-input' };
      const issued = await authority.issue(continuationRef);
      if (issued.status !== 'issued') return { status: issued.status };
      const { email, code, challengeRef, expiresAt } = issued;
      try {
        const sent = await delivery.deliver({ email, code, expiresAt });
        return sent === 'accepted'
          ? { status: 'requested', challengeRef, expiresAt }
          : { status: 'unavailable' };
      } catch {
        return { status: 'unavailable' };
      }
    },
    async confirmCode({ continuationRef, challengeRef, code }) {
      if (
        !continuationPattern.test(continuationRef) ||
        !challengePattern.test(challengeRef) ||
        !codePattern.test(code)
      ) {
        return { status: 'invalid-input' };
      }
      return authority.confirm({ continuationRef, challengeRef, code });
    },
  };
}
