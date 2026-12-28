import type { Pool, PoolClient } from 'pg';
import type {
  OwnerProfileLoadResult,
  OwnerProfileRepository,
  OwnerProfileSaveResult,
  OwnerProfileState,
} from '../application/ports/owner-profile-repository.js';

interface OwnerRow {
  owner_id: string;
  account_id: string;
  first_name: string;
  last_name: string;
  country_ref: string | null;
  revision: string;
}

type SaveRow =
  | { status: 'saved'; revision: string }
  | { status: 'not-found' | 'association-conflict' | 'stale-revision' | 'owner-account-mismatch' };

export class PostgresOwnerRepository implements OwnerProfileRepository {
  constructor(private readonly pool: Pool | PoolClient) {}

  /** Solo para el registro coordinado de una cuenta nueva, dentro de la transacción del host. */
  async insertInitialProfile(profile: OwnerProfileState): Promise<void> {
    await this.pool.query(
      `INSERT INTO owner_profile.profiles (owner_id, account_id, first_name, last_name, country_ref)
       VALUES ($1, $2, $3, $4, $5)`,
      [
        profile.ownerId,
        profile.accountId,
        profile.firstName,
        profile.lastName,
        profile.country?.countryRef ?? null,
      ],
    );
  }

  async findByAccountId(accountId: string): Promise<OwnerProfileLoadResult> {
    try {
      const { rows } = await this.pool.query<OwnerRow>(
        `SELECT owner_id, account_id, first_name, last_name, country_ref, revision::text
         FROM owner_profile.profiles WHERE account_id = $1 LIMIT 2`,
        [accountId],
      );
      if (rows.length > 1) return { status: 'association-conflict' };
      const row = rows[0];
      if (row === undefined) return { status: 'not-found' };
      return {
        status: 'found',
        stored: {
          revision: row.revision,
          state: {
            ownerId: row.owner_id,
            accountId: row.account_id,
            firstName: row.first_name,
            lastName: row.last_name,
            country: row.country_ref === null ? null : { countryRef: row.country_ref },
          },
        },
      };
    } catch {
      return { status: 'unavailable' };
    }
  }

  async saveChanges(
    state: OwnerProfileState,
    expectedRevision: string,
  ): Promise<OwnerProfileSaveResult> {
    try {
      // La revisión se compara dentro del UPDATE, incluso tras esperar otra escritura.
      const { rows } = await this.pool.query<SaveRow>(
        `WITH association AS MATERIALIZED (
           SELECT owner_id FROM owner_profile.profiles WHERE account_id = $2 LIMIT 2
         ), saved AS (
           UPDATE owner_profile.profiles
           SET first_name = $4, last_name = $5, country_ref = $6, revision = revision + 1
           WHERE owner_id = $1 AND account_id = $2 AND revision::text = $3
             AND (SELECT count(*) FROM association) = 1
           RETURNING revision::text
         )
         SELECT CASE
           WHEN EXISTS (SELECT 1 FROM saved) THEN 'saved'
           WHEN (SELECT count(*) FROM association) > 1 THEN 'association-conflict'
           WHEN NOT EXISTS (SELECT 1 FROM association) THEN 'not-found'
           WHEN NOT EXISTS (SELECT 1 FROM association WHERE owner_id = $1) THEN 'owner-account-mismatch'
           ELSE 'stale-revision'
         END AS status, (SELECT revision FROM saved) AS revision`,
        [
          state.ownerId,
          state.accountId,
          expectedRevision,
          state.firstName,
          state.lastName,
          state.country?.countryRef ?? null,
        ],
      );
      const result = rows[0];
      if (!result) return { status: 'unavailable' };
      switch (result.status) {
        case 'saved':
          return { status: 'saved', revision: result.revision };
        case 'stale-revision':
        case 'owner-account-mismatch':
          return { status: 'conflict', reason: result.status };
        case 'not-found':
        case 'association-conflict':
          return { status: result.status };
      }
    } catch {
      return { status: 'unavailable' };
    }
  }
}
