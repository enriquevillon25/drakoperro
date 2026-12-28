import { OwnerProfile } from '../domain/aggregates/owner-profile.js';
import { OwnerProfileError } from '../domain/owner-profile-error.js';
import type { OwnerProfileState } from './ports/owner-profile-repository.js';

/** Preparación de OP para la transacción coordinada de registro; país opcional. */
export function prepareOwnerRegistration(
  data: Readonly<{
    ownerId: string;
    accountId: string;
    firstName: string;
    lastName: string;
  }>,
):
  | Readonly<{ status: 'ready'; profile: OwnerProfileState }>
  | Readonly<{ status: 'invalid-owner-name' }> {
  try {
    const profile = OwnerProfile.create(data).snapshot;
    return { status: 'ready', profile };
  } catch (error: unknown) {
    if (error instanceof OwnerProfileError) return { status: 'invalid-owner-name' };
    throw error;
  }
}
