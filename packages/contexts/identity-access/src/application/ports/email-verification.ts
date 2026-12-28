import type {
  ConfirmEmailVerificationCodeResultV1,
  ConfirmEmailVerificationCodeV1,
} from '../../contracts/index.js';

type IssueVerificationCodeResult =
  | Readonly<{
      status: 'issued';
      email: string;
      code: string;
      challengeRef: string;
      expiresAt: string;
    }>
  | Readonly<{ status: 'cooldown' | 'rejected' | 'unavailable' }>;

export interface EmailVerificationAuthority {
  /** Verifica continuación y espera por cuenta en la misma transacción que registra la emisión. */
  issue(continuationRef: string): Promise<IssueVerificationCodeResult>;
  /** Garantiza caducidad, intentos por código y cambio de estado en una transacción. */
  confirm(request: ConfirmEmailVerificationCodeV1): Promise<ConfirmEmailVerificationCodeResultV1>;
}

export interface EmailVerificationDelivery {
  deliver(
    message: Readonly<{ email: string; code: string; expiresAt: string }>,
  ): Promise<'accepted' | 'unavailable'>;
}
