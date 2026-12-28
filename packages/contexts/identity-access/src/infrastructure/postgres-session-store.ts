import { createHash, randomBytes, randomUUID } from 'node:crypto';
import type { Pool } from 'pg';
import type {
  CreateSessionResult,
  SessionAuthorityPort,
  VerifiedAccountForSession,
} from '../application/ports/session-authority.js';
import type { CurrentSessionResultV1, SignOutResultV1 } from '../contracts/index.js';

export interface IssuedSessionCredential {
  readonly value: string;
  readonly expiresAt: Date;
}

type StageSessionCredential = (credential: IssuedSessionCredential) => void | Promise<void>;

/** Autoridad persistente de sesiones. El host decide cómo transportar la credencial. */
export class PostgresSessionStore {
  constructor(
    private readonly pool: Pool,
    private readonly lifetimeSeconds: number,
  ) {
    if (
      !Number.isInteger(lifetimeSeconds) ||
      lifetimeSeconds <= 0 ||
      lifetimeSeconds > 2_147_483_647
    ) {
      throw new Error('La duración de sesión debe ser un entero positivo en segundos.');
    }
  }

  forRequest(
    credential: string | null,
    stageCredential?: StageSessionCredential,
  ): SessionAuthorityPort {
    const verifier =
      credential !== null && /^[A-Za-z0-9_-]{43}$/.test(credential) ? digest(credential) : null;
    return {
      createSession: (account) => this.createSession(account, stageCredential),
      resolveCurrentSession: () => this.resolveSession(verifier),
      revokeCurrentSession: () => this.revokeSession(verifier),
      revokeAllForAccount: (accountId) => this.revokeAllForAccount(accountId),
    };
  }

  private async createSession(
    { accountId, emailVerified, credentialRevision }: VerifiedAccountForSession,
    stageCredential: StageSessionCredential | undefined,
  ): Promise<CreateSessionResult> {
    if (emailVerified !== true || accountId.trim().length === 0 || !stageCredential) {
      return { status: 'unavailable' };
    }
    const value = randomBytes(32).toString('base64url');
    const verifier = digest(value);
    const sessionRef = randomUUID();
    const client = await this.pool.connect().catch(() => undefined);
    if (!client) return { status: 'unavailable' };
    let discard = false;
    try {
      await client.query('BEGIN');
      // Mismo orden que recuperación: credencial antes que generación de sesiones.
      if (credentialRevision !== undefined) {
        if (!/^[1-9]\d*$/.test(credentialRevision)) {
          await client.query('ROLLBACK');
          return { status: 'unavailable' };
        }
        const checked = await client.query(
          `SELECT account_id FROM identity_access.password_credentials
           WHERE account_id = $1 AND credential_revision::text = $2 AND email_verified_at IS NOT NULL FOR UPDATE`,
          [accountId, credentialRevision],
        );
        if (checked.rowCount !== 1) {
          await client.query('ROLLBACK');
          return { status: 'unavailable' };
        }
      }
      // La fila de cuenta ordena las emisiones y las invalidaciones globales.
      const { rows } = await client.query<{ expires_at: Date }>(
        `WITH account AS (
           INSERT INTO identity_access.session_accounts AS account (account_id)
           VALUES ($1)
           ON CONFLICT (account_id) DO UPDATE SET generation = account.generation
           RETURNING account_id, generation
         )
         INSERT INTO identity_access.sessions
           (session_ref, account_id, generation, credential_digest, expires_at)
         SELECT $2, account_id, generation, $3,
                statement_timestamp() + $4::integer * interval '1 second'
         FROM account RETURNING expires_at`,
        [accountId, sessionRef, verifier, this.lifetimeSeconds],
      );
      const issued = rows[0];
      if (issued === undefined) throw new Error('No se pudo preparar la sesión.');
      await stageCredential({ value, expiresAt: issued.expires_at });
      await client.query('COMMIT');
      return { status: 'created', session: { accountId, sessionRef, emailVerified: true } };
    } catch {
      discard = true;
      await client.query('ROLLBACK').catch(() => undefined);
      return { status: 'unavailable' };
    } finally {
      client.release(discard);
    }
  }

  private async resolveSession(verifier: Buffer | null): Promise<CurrentSessionResultV1> {
    if (verifier === null) return { status: 'anonymous' };
    try {
      const { rows } = await this.pool.query<{ account_id: string; session_ref: string }>(
        `SELECT s.account_id, s.session_ref
         FROM identity_access.sessions s
         JOIN identity_access.session_accounts a ON a.account_id = s.account_id
         WHERE s.credential_digest = $1 AND s.generation = a.generation
           AND s.revoked_at IS NULL AND s.expires_at > statement_timestamp()`,
        [verifier],
      );
      const row = rows[0];
      if (row === undefined) return { status: 'anonymous' };
      return {
        status: 'authenticated',
        session: { accountId: row.account_id, sessionRef: row.session_ref, emailVerified: true },
      };
    } catch {
      return { status: 'unavailable' };
    }
  }

  private async revokeSession(verifier: Buffer | null): Promise<SignOutResultV1> {
    if (verifier === null) return { status: 'signed-out' };
    try {
      await this.pool.query(
        `UPDATE identity_access.sessions SET revoked_at = statement_timestamp()
         WHERE credential_digest = $1 AND revoked_at IS NULL`,
        [verifier],
      );
      return { status: 'signed-out' };
    } catch {
      return { status: 'unavailable' };
    }
  }

  private async revokeAllForAccount(
    accountId: string,
  ): Promise<Readonly<{ status: 'revoked' | 'unavailable' }>> {
    if (accountId.trim().length === 0) return { status: 'unavailable' };
    try {
      await this.pool.query(
        `INSERT INTO identity_access.session_accounts AS account (account_id, generation)
         VALUES ($1, 1)
         ON CONFLICT (account_id) DO UPDATE SET generation = account.generation + 1`,
        [accountId],
      );
      return { status: 'revoked' };
    } catch {
      return { status: 'unavailable' };
    }
  }
}

function digest(value: string): Buffer {
  return createHash('sha256').update(value).digest();
}
