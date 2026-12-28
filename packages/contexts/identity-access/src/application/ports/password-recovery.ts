import type {
  ConfirmPasswordRecoveryV1,
  ConfirmPasswordRecoveryResultV1,
  ResetPasswordV1,
  ResetPasswordResultV1,
} from '../../contracts/account-lifecycle.js';
import type { EmailVerificationDelivery } from './email-verification.js';

export type RecoveryIssueResult =
  | Readonly<{
      status: 'issued';
      recoveryRef: string;
      message: Parameters<EmailVerificationDelivery['deliver']>[0];
    }>
  | Readonly<{ status: 'continued'; recoveryRef: string }>
  | Readonly<{ status: 'unavailable' }>;

export interface PasswordRecoveryAuthority {
  issue(email: string): Promise<RecoveryIssueResult>;
  confirm(request: ConfirmPasswordRecoveryV1): Promise<ConfirmPasswordRecoveryResultV1>;
  /** Confirma contraseña, revisión de credencial, autorización y revocación global en una transacción. */
  reset(request: ResetPasswordV1): Promise<ResetPasswordResultV1>;
}
