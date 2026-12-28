export interface RegistrationPolicyV1 {
  readonly termsVersion: string;
  readonly privacyVersion: string;
}

export interface PasswordAccountRegistrationV1 {
  readonly email: string;
  readonly password: string;
  readonly consent: RegistrationPolicyV1 &
    Readonly<{
      termsAccepted: boolean;
      privacyAcknowledged: boolean;
    }>;
}

export type RegisterPasswordAccountResultV1 =
  | Readonly<{
      status: 'requires-email-verification';
      continuation: Readonly<{ purpose: 'email-verification'; continuationRef: string }>;
    }>
  | Readonly<{ status: 'invalid-input'; field: 'email' | 'password' | 'consent' | 'owner-name' }>
  | Readonly<{ status: 'email-unavailable' | 'unavailable' | 'outcome-unknown' }>;

export type RequestPasswordRecoveryResultV1 =
  | Readonly<{ status: 'accepted'; recoveryRef: string }>
  | Readonly<{ status: 'invalid-input' | 'unavailable' }>;

export interface ConfirmPasswordRecoveryV1 {
  readonly recoveryRef: string;
  readonly code: string;
}

export type ConfirmPasswordRecoveryResultV1 =
  | Readonly<{ status: 'reset-authorized'; resetRef: string; expiresAt: string }>
  | Readonly<{ status: 'incorrect'; attemptsRemaining: number }>
  | Readonly<{
      status: 'invalid-input' | 'rejected' | 'expired' | 'attempts-exhausted' | 'unavailable';
    }>;

export interface ResetPasswordV1 {
  readonly resetRef: string;
  readonly newPassword: string;
}

export type ResetPasswordResultV1 = Readonly<{
  status:
    | 'password-reset'
    | 'invalid-input'
    | 'invalid-password'
    | 'rejected'
    | 'expired'
    | 'unavailable'
    | 'outcome-unknown';
}>;

export interface PasswordRecoveryCommandsV1 {
  requestCode(request: Readonly<{ email: string }>): Promise<RequestPasswordRecoveryResultV1>;
  confirmCode(request: ConfirmPasswordRecoveryV1): Promise<ConfirmPasswordRecoveryResultV1>;
  resetPassword(request: ResetPasswordV1): Promise<ResetPasswordResultV1>;
}
