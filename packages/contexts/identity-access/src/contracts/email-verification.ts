export interface RequestEmailVerificationCodeV1 {
  readonly continuationRef: string;
}

export interface ConfirmEmailVerificationCodeV1 extends RequestEmailVerificationCodeV1 {
  readonly challengeRef: string;
  readonly code: string;
}

export type RequestEmailVerificationCodeResultV1 =
  | Readonly<{ status: 'requested'; challengeRef: string; expiresAt: string }>
  | Readonly<{ status: 'cooldown' | 'invalid-input' | 'rejected' | 'unavailable' }>;

export type ConfirmEmailVerificationCodeResultV1 =
  | Readonly<{ status: 'incorrect'; attemptsRemaining: number }>
  | Readonly<{
      status:
        | 'verified'
        | 'expired'
        | 'attempts-exhausted'
        | 'invalid-input'
        | 'rejected'
        | 'unavailable';
    }>;

/** CU-IA-04/05. El resultado de verificación no contiene credenciales de sesión. */
export interface EmailVerificationCommandsV1 {
  requestCode(
    request: RequestEmailVerificationCodeV1,
  ): Promise<RequestEmailVerificationCodeResultV1>;
  confirmCode(
    request: ConfirmEmailVerificationCodeV1,
  ): Promise<ConfirmEmailVerificationCodeResultV1>;
}
