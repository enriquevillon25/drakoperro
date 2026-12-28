interface CandidatePayloads {
  DogRegistered: Readonly<{ dogId: string; ownerId: string }>;
  DogProfileUpdated: Readonly<{ dogId: string }>;
  DogBreedChanged: Readonly<{ dogId: string }>;
  /** Solo después de confirmar limpieza completa. Solicitud de borrado es otro paso. */
  DogDeleted: Readonly<{ dogId: string; ownerId: string }>;
  DogDeathRegistered: Readonly<{ dogId: string; deathDate: string }>;
  DogDeathDateCorrected: Readonly<{ dogId: string; deathDate: string }>;
  DogDeathDateRemoved: Readonly<{ dogId: string }>;
  DogProfilePhotoChanged: Readonly<{ dogId: string }>;
  DogCollectionReordered: Readonly<{ ownerId: string }>;
  DogProfileShared: Readonly<{ dogId: string; shareId: string }>;
  DogProfileShareRevoked: Readonly<{ dogId: string; shareId: string }>;
}
export type CandidateEventName = keyof CandidatePayloads;
export type DogProfileEventCandidateV1 = {
  [Name in CandidateEventName]: Readonly<{
    schemaVersion: 1;
    eventId: string;
    name: Name;
    aggregateRevision: number;
    occurredAtEpochMilliseconds: number;
    payload: CandidatePayloads[Name];
  }>;
}[CandidateEventName];

/** Trazabilidad documental; no bus, publicación ni efectos externos implementados. */
export const candidateEventRules = Object.freeze({
  DogRegistered: ['RN-DP-01', 'RN-DP-02', 'RN-DP-08', 'RN-DP-60'],
  DogProfileUpdated: ['RN-DP-29', 'RN-DP-34', 'RN-DP-48'],
  DogBreedChanged: ['RN-DP-20', 'RN-DP-59', 'RN-DP-70'],
  DogDeleted: ['RN-DP-22', 'RN-DP-30'],
  DogDeathRegistered: ['RN-DP-23', 'RN-DP-24', 'RN-DP-39'],
  DogDeathDateCorrected: ['RN-DP-15', 'RN-DP-32'],
  DogDeathDateRemoved: ['RN-DP-32', 'RN-DP-33', 'RN-DP-40', 'RN-DP-49'],
  DogProfilePhotoChanged: ['RN-DP-12', 'RN-DP-59'],
  DogCollectionReordered: ['RN-DP-36', 'RN-DP-44', 'RN-DP-49'],
  DogProfileShared: ['RN-DP-31', 'RN-DP-37', 'RN-DP-38', 'RN-DP-42', 'RN-DP-47'],
  DogProfileShareRevoked: ['RN-DP-47'],
} as const satisfies Record<CandidateEventName, readonly `RN-DP-${string}`[]>);
