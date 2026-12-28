import type { BreedReferenceV1, IdentifiedBreedReferenceV1 } from '../src/contracts/index.js';

const selections = [
  { kind: 'identified', breedId: 'catalog-reference' },
  { kind: 'mixed' },
  { kind: 'unknown' },
] as const satisfies readonly BreedReferenceV1[];

const mixedWithCatalogId = { ...selections[1], breedId: 'catalog-reference' };
// @ts-expect-error Un caso mestizo carece de identificador de raza en el contrato publicado.
const ambiguousSelection: BreedReferenceV1 = mixedWithCatalogId;
void ambiguousSelection;

// @ts-expect-error Una selección desconocida carece de la referencia necesaria para consultar una raza concreta.
const lookupReference: IdentifiedBreedReferenceV1 = selections[2];
void lookupReference;
