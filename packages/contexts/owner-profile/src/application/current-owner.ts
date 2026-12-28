import type {
  CurrentOwnerQueryV1,
  CurrentOwnerResultV1,
  MyOwnerProfileResultV1,
  OwnerProfileAccessFailureV1,
  OwnerProfileQueriesV1,
  OwnerProfileViewV1,
} from '../contracts/index.js';
import { OwnerProfile } from '../domain/aggregates/owner-profile.js';
import { OwnerProfileError } from '../domain/owner-profile-error.js';
import type { OwnerIdentityLookup } from './ports/owner-identity-lookup.js';
import type { OwnerProfileRepository } from './ports/owner-profile-repository.js';

export interface OwnerProfileQueryDependencies {
  readonly identity: OwnerIdentityLookup;
  readonly repository: Pick<OwnerProfileRepository, 'findByAccountId'>;
}

type OwnerProfileRead =
  | Readonly<{ status: 'found'; profile: OwnerProfile; revision: string }>
  | OwnerProfileAccessFailureV1;

/** CU-OP-01 y DDD-REL-01/02. Consulta acotada a una petición verificada. */
export function createOwnerProfileQueries(
  dependencies: OwnerProfileQueryDependencies,
): OwnerProfileQueriesV1 & CurrentOwnerQueryV1 {
  return Object.freeze({
    async getMyProfile(): Promise<MyOwnerProfileResultV1> {
      const read = await loadCurrentOwnerProfile(dependencies);
      return read.status === 'found'
        ? { status: 'found', profile: ownerProfileView(read.profile, read.revision) }
        : read;
    },
    async resolveCurrentOwner(): Promise<CurrentOwnerResultV1> {
      const read = await loadCurrentOwnerProfile(dependencies);
      if (read.status !== 'found') return read;

      const { ownerId, accountId } = read.profile.snapshot;
      return { status: 'resolved', owner: { ownerId, accountId } };
    },
  });
}

export async function loadCurrentOwnerProfile({
  identity,
  repository,
}: OwnerProfileQueryDependencies): Promise<OwnerProfileRead> {
  const principal = await identity.resolveCurrentPrincipal();
  if (principal.status !== 'authenticated') return principal;

  const result = await repository.findByAccountId(principal.accountId);
  if (result.status === 'not-found') return { status: 'profile-missing' };
  if (result.status !== 'found') return { status: result.status };

  const { state, revision } = result.stored;
  if (state.accountId !== principal.accountId) return { status: 'association-conflict' };
  try {
    return { status: 'found', profile: OwnerProfile.create(state), revision };
  } catch (error: unknown) {
    if (error instanceof OwnerProfileError) return { status: 'unavailable' };
    throw error;
  }
}

export function ownerProfileView(profile: OwnerProfile, revision: string): OwnerProfileViewV1 {
  const { ownerId, firstName, lastName, country } = profile.snapshot;
  return { ownerId, firstName, lastName, country, revision };
}
