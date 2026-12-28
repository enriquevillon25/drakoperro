import type { PhotoId, PhotoReference } from '../value-objects/identifiers.js';

/** Entidad interna de Dog. No tiene repositorio independiente. */
export class DogPhoto {
  private constructor(
    readonly id: PhotoId,
    readonly reference: PhotoReference,
  ) {
    Object.freeze(this);
  }
  static create(id: PhotoId, reference: PhotoReference): DogPhoto {
    return new DogPhoto(id, reference);
  }
}
