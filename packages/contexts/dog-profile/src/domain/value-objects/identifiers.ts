import { requireRule } from '../domain-error.js';

declare const identity: unique symbol;
type Identifier<Name extends string> = string & { readonly [identity]: Name };
export type DogId = Identifier<'DogId'>;
export type OwnerId = Identifier<'OwnerId'>;
export type BreedId = Identifier<'BreedId'>;
export type PhotoId = Identifier<'PhotoId'>;
export type ShareId = Identifier<'ShareId'>;
export type PhotoReference = Identifier<'PhotoReference'>;
export type ShareTokenDigest = Identifier<'ShareTokenDigest'>;

function identifier<Name extends string>(value: string): Identifier<Name> {
  requireRule(
    typeof value === 'string' && value.length > 0,
    'TECH_EMPTY_REFERENCE',
    'La referencia debe estar presente.',
  );
  return value as Identifier<Name>;
}

// Sin imponer UUID, URL de storage, formato criptográfico ni proveedor.
export const dogId = (value: string): DogId => identifier<'DogId'>(value);
export const ownerId = (value: string): OwnerId => identifier<'OwnerId'>(value);
export const breedId = (value: string): BreedId => identifier<'BreedId'>(value);
export const photoId = (value: string): PhotoId => identifier<'PhotoId'>(value);
export const shareId = (value: string): ShareId => identifier<'ShareId'>(value);
export const photoReference = (value: string): PhotoReference =>
  identifier<'PhotoReference'>(value);
/** El adaptador futuro genera el secreto; el dominio conserva solo su referencia/digest. */
export const shareTokenDigest = (value: string): ShareTokenDigest =>
  identifier<'ShareTokenDigest'>(value);
