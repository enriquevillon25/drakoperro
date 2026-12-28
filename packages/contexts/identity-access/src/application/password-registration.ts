import type {
  PasswordAccountRegistrationV1,
  RegistrationPolicyV1,
} from '../contracts/account-lifecycle.js';
import { isSingleMailbox, meetsLocalPasswordPolicy } from '../domain/password-policy.js';

export type ValidatedPasswordRegistration = Readonly<{
  email: string;
  password: string;
  termsVersion: string;
  privacyVersion: string;
}>;

/** CU-IA-01; RN-IA-01/04/05/13. La unicidad se protege al confirmar, no aquí. */
export function preparePasswordRegistration(
  request: PasswordAccountRegistrationV1,
  policy: RegistrationPolicyV1,
):
  | Readonly<{ status: 'ready'; registration: ValidatedPasswordRegistration }>
  | Readonly<{ status: 'invalid-input'; field: 'email' | 'password' | 'consent' }> {
  if (!isSingleMailbox(request.email)) return { status: 'invalid-input', field: 'email' };
  if (!meetsLocalPasswordPolicy(request.password))
    return { status: 'invalid-input', field: 'password' };
  const { consent } = request;
  if (
    consent.termsAccepted !== true ||
    consent.privacyAcknowledged !== true ||
    consent.termsVersion !== policy.termsVersion ||
    consent.privacyVersion !== policy.privacyVersion ||
    policy.termsVersion.trim().length === 0 ||
    policy.privacyVersion.trim().length === 0
  ) {
    return { status: 'invalid-input', field: 'consent' };
  }
  return {
    status: 'ready',
    registration: {
      email: request.email,
      password: request.password,
      termsVersion: policy.termsVersion,
      privacyVersion: policy.privacyVersion,
    },
  };
}
