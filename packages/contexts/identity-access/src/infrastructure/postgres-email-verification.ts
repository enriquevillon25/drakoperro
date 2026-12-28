import { createHash, createHmac, randomInt, randomUUID, timingSafeEqual } from 'node:crypto';
import type { Pool, PoolClient } from 'pg';
import { emailVerificationCodePolicy as policy } from '../application/email-verification.js';
import type { EmailVerificationAuthority } from '../application/ports/email-verification.js';
import type {
  ConfirmEmailVerificationCodeResultV1,
  ConfirmEmailVerificationCodeV1,
} from '../contracts/index.js';

interface PendingAccountRow {
  account_id: string;
  email: string;
  verified: boolean;
}

type Failure = Readonly<{ status: 'rejected' | 'unavailable' }>;
type IssueResult = Awaited<ReturnType<EmailVerificationAuthority['issue']>>;

export class PostgresEmailVerification implements EmailVerificationAuthority {
  private readonly key: Buffer;

  constructor(
    private readonly pool: Pool,
    macKey: Uint8Array,
  ) {
    if (macKey.byteLength < 32)
      throw new Error('La clave de verificación requiere 32 bytes o más.');
    this.key = Buffer.from(macKey);
  }

  issue(continuationRef: string): Promise<IssueResult> {
    return this.withAccountLock(continuationRef, async (client, account): Promise<IssueResult> => {
      if (account.verified) return { status: 'rejected' };
      const recent = await client.query(
        `SELECT 1 FROM identity_access.email_verification_codes
           WHERE account_id = $1
             AND issued_at > clock_timestamp() - $2::integer * interval '1 second'
           LIMIT 1`,
        [account.account_id, policy.retryDelaySeconds],
      );
      if (recent.rowCount !== 0) return { status: 'cooldown' };

      const challengeRef = randomUUID();
      const code = randomInt(10 ** policy.digits)
        .toString()
        .padStart(policy.digits, '0');
      const { rows } = await client.query<{ expires_at: Date }>(
        `WITH issued AS (SELECT clock_timestamp() AS now)
         INSERT INTO identity_access.email_verification_codes
           (challenge_ref, account_id, email, code_mac, issued_at, expires_at)
         SELECT $1, $2, $3, $4, now, now + $5::integer * interval '1 second'
         FROM issued RETURNING expires_at`,
        [
          challengeRef,
          account.account_id,
          account.email,
          this.mac(challengeRef, code),
          policy.lifetimeSeconds,
        ],
      );
      const row = rows[0];
      if (!row) return { status: 'unavailable' };
      return {
        status: 'issued',
        email: account.email,
        code,
        challengeRef,
        expiresAt: row.expires_at.toISOString(),
      };
    });
  }

  confirm({
    continuationRef,
    challengeRef,
    code,
  }: ConfirmEmailVerificationCodeV1): Promise<ConfirmEmailVerificationCodeResultV1> {
    return this.withAccountLock(
      continuationRef,
      async (client, account): Promise<ConfirmEmailVerificationCodeResultV1> => {
        const { rows } = await client.query<{
          code_mac: Buffer;
          incorrect_attempts: number;
          expired: boolean;
        }>(
          `SELECT code_mac, incorrect_attempts, expires_at <= clock_timestamp() AS expired
           FROM identity_access.email_verification_codes
           WHERE challenge_ref = $1 AND account_id = $2 AND email = $3`,
          [challengeRef, account.account_id, account.email],
        );
        const stored = rows[0];
        if (!stored) return { status: 'rejected' };
        if (stored.expired) return { status: 'expired' };
        if (stored.incorrect_attempts >= policy.maxIncorrectAttempts) {
          return { status: 'attempts-exhausted' };
        }
        if (!timingSafeEqual(stored.code_mac, this.mac(challengeRef, code))) {
          const incorrectAttempts = stored.incorrect_attempts + 1;
          await client.query(
            `UPDATE identity_access.email_verification_codes SET incorrect_attempts = $2
             WHERE challenge_ref = $1`,
            [challengeRef, incorrectAttempts],
          );
          const attemptsRemaining = policy.maxIncorrectAttempts - incorrectAttempts;
          return attemptsRemaining === 0
            ? { status: 'attempts-exhausted' }
            : { status: 'incorrect', attemptsRemaining };
        }
        await client.query(
          `UPDATE identity_access.password_credentials SET email_verified_at = clock_timestamp()
           WHERE account_id = $1 AND email_verified_at IS NULL`,
          [account.account_id],
        );
        return { status: 'verified' };
      },
    );
  }

  private async withAccountLock<T>(
    continuationRef: string,
    run: (client: PoolClient, account: PendingAccountRow) => Promise<T>,
  ): Promise<T | Failure> {
    const client = await this.pool.connect().catch(() => null);
    if (!client) return { status: 'unavailable' };
    let discard = false;
    try {
      await client.query('BEGIN');
      // Emisión y confirmación comparten el mismo bloqueo de cuenta para todas sus continuaciones.
      const { rows } = await client.query<PendingAccountRow>(
        `SELECT p.account_id, p.email, p.email_verified_at IS NOT NULL AS verified
         FROM identity_access.email_verification_continuations c
         JOIN identity_access.password_credentials p ON p.account_id = c.account_id
         WHERE c.credential_digest = $1 AND c.expires_at > clock_timestamp()
         FOR UPDATE OF p`,
        [createHash('sha256').update(continuationRef).digest()],
      );
      const account = rows[0];
      const result = account ? await run(client, account) : { status: 'rejected' as const };
      await client.query('COMMIT');
      return result;
    } catch {
      discard = true;
      await client.query('ROLLBACK').catch(() => undefined);
      return { status: 'unavailable' };
    } finally {
      client.release(discard);
    }
  }

  private mac(challengeRef: string, code: string): Buffer {
    return createHmac('sha256', this.key)
      .update(`email-verification:${challengeRef}:${code}`)
      .digest();
  }
}
