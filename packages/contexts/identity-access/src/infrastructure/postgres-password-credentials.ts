import { randomBytes } from 'node:crypto';
import type { Pool } from 'pg';
import type {
  AuthenticationProviderPort,
  CredentialCheckResult,
} from '../application/ports/authentication-provider.js';
import type { PasswordSignInRequestV1 } from '../contracts/index.js';
import { matchesPassword, supportsPasswordVerifier } from './password-hash.js';

interface CredentialRow {
  account_id: string;
  email_verified: boolean;
  verifier_version: number;
  password_salt: Buffer;
  password_digest: Buffer;
  credential_revision: string;
}

/** Proveedor de contraseña para cuentas previamente aprovisionadas. */
export class PostgresPasswordCredentials implements Pick<
  AuthenticationProviderPort,
  'verifyPassword'
> {
  private readonly dummy = { version: 1, salt: randomBytes(16), digest: randomBytes(32) };
  private checksInProgress = 0;

  constructor(private readonly pool: Pool) {}

  async verifyPassword({
    email,
    password,
  }: PasswordSignInRequestV1): Promise<CredentialCheckResult> {
    // Acota la memoria usada por scrypt sin bloquear cuentas ni cambiar la política de contraseña.
    if (this.checksInProgress >= 4) return { status: 'unavailable' };
    this.checksInProgress += 1;
    try {
      const { rows } = await this.pool.query<CredentialRow>(
        `SELECT account_id, verifier_version, password_salt, password_digest, credential_revision::text,
                email_verified_at IS NOT NULL AS email_verified
         FROM identity_access.password_credentials WHERE email = $1`,
        [email],
      );
      const row = rows[0];
      const verifier = row && {
        version: row.verifier_version,
        salt: row.password_salt,
        digest: row.password_digest,
      };
      const supported = verifier !== undefined && supportsPasswordVerifier(verifier);
      // Un correo ausente recorre el mismo cálculo de scrypt que una contraseña incorrecta.
      const matched = await matchesPassword(password, supported ? verifier : this.dummy);
      if (row === undefined || !supported || !matched) return { status: 'rejected' };
      return {
        status: 'accepted',
        account: {
          accountId: row.account_id,
          method: 'password',
          emailVerification: row.email_verified ? 'verified' : 'unverified',
          credentialRevision: row.credential_revision,
        },
      };
    } catch {
      return { status: 'unavailable' };
    } finally {
      this.checksInProgress -= 1;
    }
  }
}
