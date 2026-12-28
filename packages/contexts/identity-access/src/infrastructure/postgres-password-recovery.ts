import {
  createHash,
  createHmac,
  randomBytes,
  randomInt,
  randomUUID,
  timingSafeEqual,
} from 'node:crypto';
import type { Pool, PoolClient } from 'pg';
import type {
  PasswordRecoveryAuthority,
  RecoveryIssueResult,
} from '../application/ports/password-recovery.js';
import { passwordRecoveryCodePolicy as policy } from '../application/password-recovery.js';
import type {
  ConfirmPasswordRecoveryV1,
  ConfirmPasswordRecoveryResultV1,
  ResetPasswordV1,
  ResetPasswordResultV1,
} from '../contracts/account-lifecycle.js';
import { hashPassword } from './password-hash.js';

interface Account {
  account_id: string;
  email: string;
  credential_revision: string;
}
interface Challenge {
  challenge_ref: string;
  expires_at: Date;
}
const digest = (value: string) => createHash('sha256').update(value).digest();
const token = () => randomBytes(32).toString('base64url');

export class PostgresPasswordRecovery implements PasswordRecoveryAuthority {
  private readonly key: Buffer;
  private hashesInProgress = 0;

  constructor(
    private readonly pool: Pool,
    key: Uint8Array,
  ) {
    if (key.byteLength < 32)
      throw new Error('La clave de recuperación requiere al menos 32 bytes.');
    this.key = Buffer.from(key);
  }

  issue(email: string): Promise<RecoveryIssueResult> {
    const recoveryRef = token();
    return this.transaction(async (client): Promise<RecoveryIssueResult> => {
      const { rows } = await client.query<Account>(
        'SELECT account_id, email, credential_revision::text FROM identity_access.password_credentials WHERE email = $1 FOR UPDATE',
        [email],
      );
      const account = rows[0];
      if (!account) return { status: 'continued', recoveryRef };
      const recent = await client.query<Challenge & { credential_revision: string; email: string }>(
        `SELECT challenge_ref, expires_at, credential_revision::text, email FROM identity_access.password_recovery_codes
         WHERE account_id = $1 AND issued_at > clock_timestamp() - $2::integer * interval '1 second'
         ORDER BY issued_at DESC LIMIT 1`,
        [account.account_id, policy.retryDelaySeconds],
      );
      const previous = recent.rows[0];
      if (
        previous &&
        (previous.credential_revision !== account.credential_revision ||
          previous.email !== account.email)
      )
        return { status: 'continued', recoveryRef };
      let challenge: Challenge | undefined = previous;
      let code: string | undefined;
      if (!challenge) {
        code = randomInt(10 ** policy.digits)
          .toString()
          .padStart(policy.digits, '0');
        const id = randomUUID();
        const inserted = await client.query<Challenge>(
          `WITH issued AS (SELECT clock_timestamp() AS now)
           INSERT INTO identity_access.password_recovery_codes
           (challenge_ref, account_id, email, credential_revision, code_mac, issued_at, expires_at)
           SELECT $1, $2, $3, $4::bigint, $5, now, now + $6::integer * interval '1 second' FROM issued
           RETURNING challenge_ref, expires_at`,
          [
            id,
            account.account_id,
            account.email,
            account.credential_revision,
            this.mac(id, code),
            policy.lifetimeSeconds,
          ],
        );
        challenge = inserted.rows[0];
      }
      if (!challenge) throw new Error('No se pudo preparar el desafío.');
      await client.query(
        `INSERT INTO identity_access.password_recovery_continuations (credential_digest, account_id, challenge_ref, expires_at)
         VALUES ($1, $2, $3, $4)`,
        [digest(recoveryRef), account.account_id, challenge.challenge_ref, challenge.expires_at],
      );
      return code === undefined
        ? { status: 'continued', recoveryRef }
        : {
            status: 'issued',
            recoveryRef,
            message: { email: account.email, code, expiresAt: challenge.expires_at.toISOString() },
          };
    });
  }

  confirm({
    recoveryRef,
    code,
  }: ConfirmPasswordRecoveryV1): Promise<ConfirmPasswordRecoveryResultV1> {
    return this.transaction(async (client): Promise<ConfirmPasswordRecoveryResultV1> => {
      const reference = await client.query<{ account_id: string; challenge_ref: string }>(
        'SELECT account_id, challenge_ref FROM identity_access.password_recovery_continuations WHERE credential_digest = $1',
        [digest(recoveryRef)],
      );
      const continuation = reference.rows[0];
      if (!continuation) return { status: 'rejected' };
      const account = await this.lockAccount(client, continuation.account_id);
      if (!account) return { status: 'rejected' };
      const { rows } = await client.query<
        Challenge & { code_mac: Buffer; incorrect_attempts: number; expired: boolean }
      >(
        `SELECT challenge_ref, code_mac, incorrect_attempts, expires_at, expires_at <= clock_timestamp() AS expired
         FROM identity_access.password_recovery_codes
         WHERE challenge_ref = $1 AND account_id = $2 AND email = $3 AND credential_revision = $4::bigint FOR UPDATE`,
        [
          continuation.challenge_ref,
          account.account_id,
          account.email,
          account.credential_revision,
        ],
      );
      const challenge = rows[0];
      if (!challenge) return { status: 'rejected' };
      if (challenge.expired) return { status: 'expired' };
      if (challenge.incorrect_attempts >= policy.maxIncorrectAttempts)
        return { status: 'attempts-exhausted' };
      if (!timingSafeEqual(challenge.code_mac, this.mac(challenge.challenge_ref, code))) {
        const attempts = challenge.incorrect_attempts + 1;
        await client.query(
          'UPDATE identity_access.password_recovery_codes SET incorrect_attempts = $2 WHERE challenge_ref = $1',
          [challenge.challenge_ref, attempts],
        );
        return attempts === policy.maxIncorrectAttempts
          ? { status: 'attempts-exhausted' }
          : { status: 'incorrect', attemptsRemaining: policy.maxIncorrectAttempts - attempts };
      }
      const resetRef = token();
      await client.query(
        `INSERT INTO identity_access.password_reset_grants (credential_digest, account_id, challenge_ref, credential_revision, expires_at)
         VALUES ($1, $2, $3, $4::bigint, $5)`,
        [
          digest(resetRef),
          account.account_id,
          challenge.challenge_ref,
          account.credential_revision,
          challenge.expires_at,
        ],
      );
      return {
        status: 'reset-authorized',
        resetRef,
        expiresAt: challenge.expires_at.toISOString(),
      };
    });
  }

  async reset({ resetRef, newPassword }: ResetPasswordV1): Promise<ResetPasswordResultV1> {
    // Límite de recursos del proceso, sin bloqueo de cuenta ni política de intentos nueva.
    if (this.hashesInProgress >= 4) return { status: 'unavailable' };
    this.hashesInProgress += 1;
    let client: PoolClient | undefined;
    let committing = false;
    let discard = false;
    try {
      const verifier = await hashPassword(newPassword);
      client = await this.pool.connect();
      await client.query('BEGIN');
      const found = await client.query<{ account_id: string }>(
        'SELECT account_id FROM identity_access.password_reset_grants WHERE credential_digest = $1',
        [digest(resetRef)],
      );
      const account = found.rows[0] && (await this.lockAccount(client, found.rows[0].account_id));
      if (!account) {
        await client.query('ROLLBACK');
        return { status: 'rejected' };
      }
      const { rows } = await client.query<{
        credential_revision: string;
        consumed: boolean;
        expired: boolean;
      }>(
        `SELECT credential_revision::text, consumed_at IS NOT NULL AS consumed, expires_at <= clock_timestamp() AS expired
         FROM identity_access.password_reset_grants WHERE credential_digest = $1 AND account_id = $2 FOR UPDATE`,
        [digest(resetRef), account.account_id],
      );
      const grant = rows[0];
      if (!grant || grant.consumed || grant.credential_revision !== account.credential_revision) {
        await client.query('ROLLBACK');
        return { status: 'rejected' };
      }
      if (grant.expired) {
        await client.query('ROLLBACK');
        return { status: 'expired' };
      }
      await client.query(
        `UPDATE identity_access.password_credentials
         SET verifier_version = $2, password_salt = $3, password_digest = $4, credential_revision = credential_revision + 1
         WHERE account_id = $1`,
        [account.account_id, verifier.version, verifier.salt, verifier.digest],
      );
      await client.query(
        `INSERT INTO identity_access.session_accounts AS account (account_id, generation) VALUES ($1, 1)
         ON CONFLICT (account_id) DO UPDATE SET generation = account.generation + 1`,
        [account.account_id],
      );
      await client.query(
        'UPDATE identity_access.password_reset_grants SET consumed_at = clock_timestamp() WHERE credential_digest = $1',
        [digest(resetRef)],
      );
      committing = true;
      await client.query('COMMIT');
      return { status: 'password-reset' };
    } catch {
      discard = true;
      await client?.query('ROLLBACK').catch(() => undefined);
      return { status: committing ? 'outcome-unknown' : 'unavailable' };
    } finally {
      client?.release(discard);
      this.hashesInProgress -= 1;
    }
  }

  private async lockAccount(client: PoolClient, id: string): Promise<Account | undefined> {
    return (
      await client.query<Account>(
        'SELECT account_id, email, credential_revision::text FROM identity_access.password_credentials WHERE account_id = $1 FOR UPDATE',
        [id],
      )
    ).rows[0];
  }

  private async transaction<T>(
    run: (client: PoolClient) => Promise<T>,
  ): Promise<T | Readonly<{ status: 'unavailable' }>> {
    const client = await this.pool.connect().catch(() => undefined);
    if (!client) return { status: 'unavailable' };
    let discard = false;
    try {
      await client.query('BEGIN');
      const result = await run(client);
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

  private mac(id: string, code: string): Buffer {
    return createHmac('sha256', this.key).update(`password-recovery:${id}:${code}`).digest();
  }
}
