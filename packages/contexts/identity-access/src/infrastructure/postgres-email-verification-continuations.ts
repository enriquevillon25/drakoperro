import { createHash, randomBytes } from 'node:crypto';
import type { Pool } from 'pg';
import type {
  EmailVerificationContinuationResult,
  EmailVerificationContinuations,
} from '../application/ports/email-verification-continuations.js';

/** Emite referencias de continuación para cuentas con correo pendiente. */
export class PostgresEmailVerificationContinuations implements EmailVerificationContinuations {
  constructor(
    private readonly pool: Pool,
    private readonly lifetimeSeconds: number,
  ) {
    if (
      !Number.isInteger(lifetimeSeconds) ||
      lifetimeSeconds <= 0 ||
      lifetimeSeconds > 2_147_483_647
    ) {
      throw new Error('La duración de la continuación debe ser un entero positivo en segundos.');
    }
  }

  async createForAccount(accountId: string): Promise<EmailVerificationContinuationResult> {
    const continuationRef = randomBytes(32).toString('base64url');
    const verifier = createHash('sha256').update(continuationRef).digest();
    try {
      const inserted = await this.pool.query(
        `INSERT INTO identity_access.email_verification_continuations
           (credential_digest, account_id, expires_at)
         SELECT $1, account_id, statement_timestamp() + $3::integer * interval '1 second'
         FROM identity_access.password_credentials
         WHERE account_id = $2 AND email_verified_at IS NULL`,
        [verifier, accountId, this.lifetimeSeconds],
      );
      return inserted.rowCount === 1
        ? { status: 'created', continuationRef }
        : { status: 'unavailable' };
    } catch {
      return { status: 'unavailable' };
    }
  }
}
