import { createHash, randomBytes } from 'node:crypto';
import type { PoolClient } from 'pg';
import type { ValidatedPasswordRegistration } from '../application/password-registration.js';
import type { PasswordVerifier } from './password-hash.js';

/** El host abre y confirma la transacción compartida con OP. No emite sesión. */
export async function insertPasswordRegistration(
  client: PoolClient,
  accountId: string,
  registration: Omit<ValidatedPasswordRegistration, 'password'>,
  verifier: PasswordVerifier,
  continuationLifetimeSeconds: number,
): Promise<string> {
  if (
    !Number.isInteger(continuationLifetimeSeconds) ||
    continuationLifetimeSeconds < 1 ||
    continuationLifetimeSeconds > 2_147_483_647
  ) {
    throw new Error('Duración de continuación inválida.');
  }
  await client.query(
    `INSERT INTO identity_access.password_credentials
     (account_id, email, verifier_version, password_salt, password_digest)
     VALUES ($1, $2, $3, $4, $5)`,
    [accountId, registration.email, verifier.version, verifier.salt, verifier.digest],
  );
  await client.query(
    `INSERT INTO identity_access.registration_consents
     (account_id, terms_version, privacy_version) VALUES ($1, $2, $3)`,
    [accountId, registration.termsVersion, registration.privacyVersion],
  );
  const continuationRef = randomBytes(32).toString('base64url');
  await client.query(
    `INSERT INTO identity_access.email_verification_continuations (credential_digest, account_id, expires_at)
     VALUES ($1, $2, clock_timestamp() + $3::integer * interval '1 second')`,
    [createHash('sha256').update(continuationRef).digest(), accountId, continuationLifetimeSeconds],
  );
  return continuationRef;
}
