import type { DogName } from './value-objects/dog-name.js';
import type { DogId, OwnerId } from './value-objects/identifiers.js';
import type { Instant } from './value-objects/sharing.js';
import type { ProfileShare } from './aggregates/profile-share.js';

/** Diagnóstico previo únicamente. El repositorio tiene que arbitrar la carrera al guardar. */
export class DogNameUniquenessService {
  static conflicts(
    candidate: Readonly<{ id: DogId; ownerId: OwnerId; name: DogName }>,
    existing: Readonly<{ id: DogId; ownerId: OwnerId; name: DogName }>,
  ): boolean {
    return (
      candidate.id !== existing.id &&
      candidate.ownerId === existing.ownerId &&
      candidate.name.equals(existing.name)
    );
  }
}

/** No prueba ausencia de otros enlaces no cargados; no garantiza exclusión concurrente. */
export class ProfileSharingPolicy {
  static conflicts(dogId: DogId, existing: ProfileShare, now: Instant): boolean {
    return existing.dogId === dogId && existing.isActiveAt(now);
  }
}
