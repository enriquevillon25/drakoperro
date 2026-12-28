export type EmailVerificationContinuationResult =
  Readonly<{ status: 'created'; continuationRef: string }> | Readonly<{ status: 'unavailable' }>;

/** Emite una referencia restringida a verificación. No crea sesión ni decide las reglas del código. */
export interface EmailVerificationContinuations {
  createForAccount(accountId: string): Promise<EmailVerificationContinuationResult>;
}
