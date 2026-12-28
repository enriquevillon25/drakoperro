import type { PasswordRecoveryCommandsV1 } from '../contracts/account-lifecycle.js';
import { isSingleMailbox, meetsLocalPasswordPolicy } from '../domain/password-policy.js';
import type { PasswordRecoveryAuthority } from './ports/password-recovery.js';
import type { EmailVerificationDelivery } from './ports/email-verification.js';

/** RN-IA-06/16/17/18/21. Política propia de recuperación, separada de la verificación del correo. */
export const passwordRecoveryCodePolicy = Object.freeze({
  digits: 6,
  lifetimeSeconds: 600,
  retryDelaySeconds: 30,
  maxIncorrectAttempts: 5,
});
const reference = /^[A-Za-z0-9_-]{43}$/;

export function createPasswordRecovery(
  dependencies: Readonly<{
    authority: PasswordRecoveryAuthority;
    delivery: EmailVerificationDelivery;
  }>,
): PasswordRecoveryCommandsV1 {
  return {
    async requestCode({ email }) {
      if (!isSingleMailbox(email)) return { status: 'invalid-input' };
      const issued = await dependencies.authority.issue(email);
      if (issued.status === 'unavailable') return issued;
      if (issued.status === 'issued') {
        try {
          if ((await dependencies.delivery.deliver(issued.message)) !== 'accepted')
            return { status: 'unavailable' };
        } catch {
          return { status: 'unavailable' };
        }
      }
      // Misma forma para cuentas presentes, ausentes y solicitudes dentro de la espera de reenvío.
      return { status: 'accepted', recoveryRef: issued.recoveryRef };
    },
    async confirmCode(request) {
      if (!reference.test(request.recoveryRef) || !/^\d{6}$/.test(request.code))
        return { status: 'invalid-input' };
      return dependencies.authority.confirm(request);
    },
    async resetPassword(request) {
      if (!reference.test(request.resetRef)) return { status: 'invalid-input' };
      if (!meetsLocalPasswordPolicy(request.newPassword)) return { status: 'invalid-password' };
      return dependencies.authority.reset(request);
    },
  };
}
