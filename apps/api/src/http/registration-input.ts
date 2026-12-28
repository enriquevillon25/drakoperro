import type { DogBreedSelectionV1, RegisterDogCommandV1 } from '@drako/dog-profile/contracts';

function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function readBreed(value: unknown): DogBreedSelectionV1 | null {
  if (!record(value)) return null;
  if (value.kind === 'identified' && typeof value.breedId === 'string') {
    return { kind: value.kind, breedId: value.breedId };
  }
  if ((value.kind === 'mixed' || value.kind === 'unknown') && value.breedId === undefined) {
    return { kind: value.kind };
  }
  return null;
}

export function readRegistrationInput(value: unknown): RegisterDogCommandV1 | null {
  if (!record(value)) return null;
  const { operationRef, name, breed, sex, birthDate } = value;
  if (
    typeof operationRef !== 'string' ||
    typeof name !== 'string' ||
    (sex !== 'female' && sex !== 'male' && sex !== 'unknown') ||
    (birthDate !== undefined && birthDate !== null && typeof birthDate !== 'string')
  ) {
    return null;
  }
  const selection = readBreed(breed);
  if (selection === null) return null;
  return { operationRef, name, breed: selection, sex, birthDate: birthDate ?? null };
}
