import type {
  OwnerProfileChangeResultV1,
  OwnerProfileCommandsV1,
  UpdateOwnerNameRequestV1,
} from '../contracts/index.js';
import type { OwnerProfile } from '../domain/aggregates/owner-profile.js';
import { OwnerProfileError } from '../domain/owner-profile-error.js';
import { loadCurrentOwnerProfile, ownerProfileView } from './current-owner.js';
import type { OwnerIdentityLookup } from './ports/owner-identity-lookup.js';
import type { OwnerProfileRepository } from './ports/owner-profile-repository.js';

export interface OwnerNameChangeDependencies {
  readonly identity: OwnerIdentityLookup;
  readonly repository: OwnerProfileRepository;
}

/** CU-OP-02; RN-OP-02/08. La revisión de la solicitud también se verifica en el commit. */
export function createOwnerNameCommands(
  dependencies: OwnerNameChangeDependencies,
): Pick<OwnerProfileCommandsV1, 'updateMyName'> {
  return {
    async updateMyName(request: UpdateOwnerNameRequestV1): Promise<OwnerProfileChangeResultV1> {
      const current = await loadCurrentOwnerProfile(dependencies);
      if (current.status !== 'found') return current;
      if (request.expectedRevision.trim().length === 0) return { status: 'invalid-input' };
      if (current.revision !== request.expectedRevision) return { status: 'conflict' };

      let changed: OwnerProfile;
      try {
        changed = current.profile.changeName(request);
      } catch (error: unknown) {
        if (error instanceof OwnerProfileError && error.code === 'OWNER_NAME_REQUIRED') {
          return { status: 'invalid-input' };
        }
        throw error;
      }
      const saved = await dependencies.repository.saveChanges(
        changed.snapshot,
        request.expectedRevision,
      );
      if (saved.status === 'saved') {
        return { status: 'updated', profile: ownerProfileView(changed, saved.revision) };
      }
      if (saved.status === 'not-found') return { status: 'profile-missing' };
      return { status: saved.status };
    },
  };
}
