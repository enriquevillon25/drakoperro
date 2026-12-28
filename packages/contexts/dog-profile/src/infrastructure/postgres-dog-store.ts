import type { Pool, PoolClient } from 'pg';
import type {
  DogCollectionRead,
  DogCollectionReader,
} from '../application/ports/dog-collection-reader.js';
import type {
  DogRegistrationChange,
  DogRegistrationStore,
} from '../application/ports/registration.js';
import type { Stored } from '../application/ports/repositories.js';
import type {
  DogNameCommitResult,
  DogNameLoadResult,
  DogNameRepository,
  DogNameState,
} from '../application/ports/dog-name-repository.js';
import { DogCollection } from '../domain/aggregates/dog-collection.js';
import { DogName } from '../domain/value-objects/dog-name.js';
import { breedId, dogId, ownerId, photoId } from '../domain/value-objects/identifiers.js';
import type { DogId, OwnerId } from '../domain/value-objects/identifiers.js';
import { LocalDate } from '../domain/value-objects/local-date.js';
import type { BreedSelection } from '../domain/value-objects/profile.js';

interface CollectionRow {
  revision: number;
  active_dog_ids: string[];
  remembered_dog_ids: string[];
}

interface DogListRow {
  dog_id: string;
  revision: number;
  name: string;
  breed_kind: BreedSelection['kind'];
  breed_id: string | null;
  birth_date: string | null;
  death_date: string | null;
  profile_photo_id: string | null;
}

type CollectionViewRow = CollectionRow & { profiles: DogListRow[] };
type CommitResult = Awaited<ReturnType<DogRegistrationStore['commitRegistration']>>;

export class PostgresDogStore
  implements DogRegistrationStore, DogCollectionReader, DogNameRepository
{
  constructor(private readonly pool: Pool) {}

  async findNameById(id: DogId): Promise<DogNameLoadResult> {
    try {
      const { rows } = await this.pool.query<{
        dog_id: string;
        owner_id: string;
        name: string;
        revision: number;
      }>('SELECT dog_id, owner_id, name, revision FROM dog_profile.dogs WHERE dog_id = $1', [id]);
      const row = rows[0];
      if (row === undefined) return { status: 'not-found' };
      if (!Number.isSafeInteger(row.revision) || row.revision < 1) return { status: 'unavailable' };
      return {
        status: 'found',
        stored: {
          value: {
            id: dogId(row.dog_id),
            ownerId: ownerId(row.owner_id),
            name: DogName.create(row.name),
          },
          revision: row.revision,
        },
      };
    } catch {
      return { status: 'unavailable' };
    }
  }

  async saveNameWithUniqueName(
    change: DogNameState,
    expectedRevision: number,
  ): Promise<DogNameCommitResult> {
    const client = await this.pool.connect().catch(() => null);
    if (client === null) return { status: 'unavailable' };
    let committing = false;
    let discardConnection = false;
    try {
      await client.query('BEGIN');
      const result = await this.renameWithCollectionLock(client, change, expectedRevision);
      if (result.status !== 'saved') {
        await client.query('ROLLBACK');
        return result;
      }
      committing = true;
      await client.query('COMMIT');
      return result;
    } catch (error: unknown) {
      discardConnection = true;
      await client.query('ROLLBACK').catch(() => undefined);
      if (!committing && isNameConflict(error)) return { status: 'conflict', reason: 'name-taken' };
      return { status: committing ? 'outcome-unknown' : 'unavailable' };
    } finally {
      client.release(discardConnection);
    }
  }

  private async renameWithCollectionLock(
    client: PoolClient,
    { id, ownerId: owner, name }: DogNameState,
    expectedRevision: number,
  ): Promise<DogNameCommitResult> {
    // Mismo orden de bloqueo que el alta. La comprobación del nombre ocurre dentro de la transacción.
    const collection = await client.query(
      'SELECT owner_id FROM dog_profile.collections WHERE owner_id = $1 FOR UPDATE',
      [owner],
    );
    if (collection.rowCount !== 1) return { status: 'conflict', reason: 'stale-revision' };
    const { rows } = await client.query<{ revision: number }>(
      'SELECT revision FROM dog_profile.dogs WHERE dog_id = $1 AND owner_id = $2 FOR UPDATE',
      [id, owner],
    );
    if (rows[0]?.revision !== expectedRevision)
      return { status: 'conflict', reason: 'stale-revision' };
    const sameName = await client.query(
      'SELECT 1 FROM dog_profile.dogs WHERE owner_id = $1 AND name = $2 AND dog_id <> $3 LIMIT 1',
      [owner, name.value, id],
    );
    if (sameName.rowCount !== 0) return { status: 'conflict', reason: 'name-taken' };
    const updated = await client.query<{ revision: number }>(
      `UPDATE dog_profile.dogs SET name = $3, revision = revision + 1
       WHERE dog_id = $1 AND owner_id = $2 AND revision = $4 RETURNING revision`,
      [id, owner, name.value, expectedRevision],
    );
    const row = updated.rows[0];
    return row === undefined
      ? { status: 'conflict', reason: 'stale-revision' }
      : { status: 'saved', revision: row.revision };
  }

  async findByOwner(owner: OwnerId): Promise<Stored<DogCollection> | null> {
    const { rows } = await this.pool.query<CollectionRow>(
      `SELECT revision, active_dog_ids, remembered_dog_ids
       FROM dog_profile.collections WHERE owner_id = $1`,
      [owner],
    );
    const row = rows[0];
    return row === undefined
      ? null
      : { value: restoreCollection(owner, row), revision: row.revision };
  }

  async readForOwner(owner: OwnerId): Promise<DogCollectionRead> {
    try {
      const { rows } = await this.pool.query<CollectionViewRow>(
        `SELECT c.revision, c.active_dog_ids, c.remembered_dog_ids,
                COALESCE((
                  SELECT jsonb_agg(profile) FROM (
                    SELECT d.dog_id, d.revision, d.name, d.breed_kind, d.breed_id, d.profile_photo_id,
                           to_char(d.birth_date, 'YYYY-MM-DD') AS birth_date,
                           to_char(d.death_date, 'YYYY-MM-DD') AS death_date
                    FROM dog_profile.dogs d WHERE d.owner_id = c.owner_id
                  ) profile
                ), '[]'::jsonb) AS profiles
         FROM dog_profile.collections c
         WHERE c.owner_id = $1`,
        [owner],
      );
      const first = rows[0];
      return {
        status: 'found',
        collection:
          first === undefined ? DogCollection.empty(owner) : restoreCollection(owner, first),
        profiles: (first?.profiles ?? []).map((row) => ({
          id: dogId(row.dog_id),
          revision: row.revision,
          ownerId: owner,
          name: DogName.create(row.name),
          breed: readBreed(row),
          birthDate: row.birth_date === null ? null : LocalDate.parse(row.birth_date),
          deathDate: row.death_date === null ? null : LocalDate.parse(row.death_date),
          profilePhoto:
            row.profile_photo_id === null ? null : { id: photoId(row.profile_photo_id) },
        })),
      };
    } catch {
      return { status: 'unavailable' };
    }
  }

  async commitRegistration(change: DogRegistrationChange): Promise<CommitResult> {
    const client = await this.pool.connect().catch(() => null);
    if (client === null) return { status: 'unavailable' };
    let committing = false;
    let discardConnection = false;
    try {
      await client.query('BEGIN');
      const result = await this.registerWithCollectionLock(client, change);
      if (result.status !== 'registered') {
        await client.query('ROLLBACK');
        return result;
      }
      committing = true;
      await client.query('COMMIT');
      return result;
    } catch {
      discardConnection = true;
      await client.query('ROLLBACK').catch(() => undefined);
      return { status: committing ? 'outcome-unknown' : 'unavailable' };
    } finally {
      client.release(discardConnection);
    }
  }

  private async registerWithCollectionLock(
    client: PoolClient,
    { collection, dog, operationRef, expectedCollectionRevision }: DogRegistrationChange,
  ): Promise<CommitResult> {
    const { id, ownerId: owner, name, breed, sex, birthDate } = dog.snapshot;
    if (collection.ownerId !== owner || collection.activeDogIds.at(-1) !== id) {
      return { status: 'conflict', reason: 'stale-revision' };
    }
    const breedRef = breed.kind === 'identified' ? breed.breedId : null;
    const birth = birthDate?.value ?? null;
    const input = JSON.stringify([name.value, breed.kind, breedRef, sex, birth]);

    // La fila por propietario serializa las escrituras que protegen RN-DP-18/35.
    await client.query(
      'INSERT INTO dog_profile.collections (owner_id, revision) VALUES ($1, 0) ON CONFLICT DO NOTHING',
      [owner],
    );
    const { rows: collections } = await client.query<CollectionRow>(
      `SELECT revision, active_dog_ids, remembered_dog_ids
       FROM dog_profile.collections WHERE owner_id = $1 FOR UPDATE`,
      [owner],
    );
    const current = collections[0];
    if (current === undefined) return { status: 'unavailable' };

    const { rows: operations } = await client.query<{ dog_id: string; same_input: boolean }>(
      `SELECT dog_id, input = $3::jsonb AS same_input
       FROM dog_profile.registrations WHERE owner_id = $1 AND operation_ref = $2`,
      [owner, operationRef, input],
    );
    const previous = operations[0];
    if (previous !== undefined) {
      return previous.same_input
        ? { status: 'registered', dogId: previous.dog_id }
        : { status: 'conflict', reason: 'operation-key-reused' };
    }

    const sameName = await client.query(
      'SELECT 1 FROM dog_profile.dogs WHERE owner_id = $1 AND name = $2 LIMIT 1',
      [owner, name.value],
    );
    if (sameName.rowCount !== 0) return { status: 'conflict', reason: 'name-taken' };
    if ((current.revision === 0 ? null : current.revision) !== expectedCollectionRevision) {
      return { status: 'conflict', reason: 'stale-revision' };
    }
    if (
      !sameOrder(current.active_dog_ids, collection.activeDogIds.slice(0, -1)) ||
      !sameOrder(current.remembered_dog_ids, collection.rememberedDogIds)
    ) {
      return { status: 'conflict', reason: 'stale-revision' };
    }
    const inserted = await client.query(
      `INSERT INTO dog_profile.dogs (dog_id, owner_id, name, breed_kind, breed_id, sex, birth_date)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (dog_id) DO NOTHING`,
      [id, owner, name.value, breed.kind, breedRef, sex, birth],
    );
    if (inserted.rowCount === 0) return { status: 'conflict', reason: 'identity-exists' };
    await client.query(
      `UPDATE dog_profile.collections
       SET revision = revision + 1, active_dog_ids = $2 WHERE owner_id = $1`,
      [owner, [...collection.activeDogIds]],
    );
    await client.query(
      `INSERT INTO dog_profile.registrations (owner_id, operation_ref, dog_id, input)
       VALUES ($1, $2, $3, $4::jsonb)`,
      [owner, operationRef, id, input],
    );
    return { status: 'registered', dogId: id };
  }
}

function isNameConflict(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    error.code === '23505' &&
    'constraint' in error &&
    error.constraint === 'dogs_owner_name_key'
  );
}

function sameOrder(stored: readonly string[], requested: readonly string[]): boolean {
  return stored.length === requested.length && stored.every((id, index) => id === requested[index]);
}

function restoreCollection(owner: OwnerId, row: CollectionRow): DogCollection {
  return DogCollection.restore(
    owner,
    row.active_dog_ids.map(dogId),
    row.remembered_dog_ids.map(dogId),
  );
}

function readBreed(row: DogListRow): BreedSelection {
  if (row.breed_kind !== 'identified') return { kind: row.breed_kind };
  return { kind: 'identified', breedId: breedId(row.breed_id ?? '') };
}
