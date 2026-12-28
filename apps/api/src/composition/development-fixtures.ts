import { hashPassword } from '@drako/identity-access/infrastructure';
import type { PoolClient } from 'pg';

interface DevelopmentAccount {
  readonly accountId: string;
  readonly ownerId: string;
  readonly email: string;
  readonly password: string;
  readonly verified: boolean;
}

/** Fixture local invocado solo por dev:setup, dentro de su transacción de aprovisionamiento. */
export async function provisionDevelopmentAccounts(
  client: PoolClient,
  accounts: readonly DevelopmentAccount[],
): Promise<void> {
  for (const account of accounts) {
    const existing = await client.query<{ account_id: string }>(
      'SELECT account_id FROM identity_access.password_credentials WHERE email = $1',
      [account.email],
    );
    if (existing.rowCount && existing.rowCount > 0) {
      if (existing.rows[0]?.account_id !== account.accountId) {
        throw new Error(`La cuenta ${account.email} ya existe con otro ID. No se modificó.`);
      }
      continue;
    }
    const verifier = await hashPassword(account.password);
    await client.query(
      `INSERT INTO identity_access.password_credentials
       (account_id, email, verifier_version, password_salt, password_digest, email_verified_at)
       VALUES ($1, $2, $3, $4, $5, CASE WHEN $6::boolean THEN statement_timestamp() END)`,
      [
        account.accountId,
        account.email,
        verifier.version,
        verifier.salt,
        verifier.digest,
        account.verified,
      ],
    );
    await client.query(
      `INSERT INTO owner_profile.profiles (owner_id, account_id, first_name, last_name)
       VALUES ($1, $2, 'Usuario', 'Postman')`,
      [account.ownerId, account.accountId],
    );
  }
}
