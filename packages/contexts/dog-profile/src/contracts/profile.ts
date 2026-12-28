export type DogBreedSelectionV1 =
  | Readonly<{ kind: 'identified'; breedId: string }>
  | Readonly<{ kind: 'mixed'; breedId?: never }>
  | Readonly<{ kind: 'unknown'; breedId?: never }>;
