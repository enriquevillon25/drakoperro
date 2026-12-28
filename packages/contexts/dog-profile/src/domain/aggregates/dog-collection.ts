import { requireRule } from '../domain-error.js';
import type { DogId, OwnerId } from '../value-objects/identifiers.js';

export interface DogMembership {
  readonly dogId: DogId;
  readonly ownerId: OwnerId;
}

/** Posee referencias y orden, nunca copias completas de Dog. */
export class DogCollection {
  private constructor(
    readonly ownerId: OwnerId,
    readonly activeDogIds: readonly DogId[],
    readonly rememberedDogIds: readonly DogId[],
  ) {
    Object.freeze(this);
  }

  static empty(ownerId: OwnerId): DogCollection {
    return new DogCollection(ownerId, Object.freeze([]), Object.freeze([]));
  }
  static restore(
    ownerId: OwnerId,
    activeDogIds: readonly DogId[],
    rememberedDogIds: readonly DogId[],
  ): DogCollection {
    const total = activeDogIds.length + rememberedDogIds.length;
    requireRule(
      new Set([...activeDogIds, ...rememberedDogIds]).size === total,
      'DUPLICATE_DOG_REFERENCE',
      'Cada perro debe aparecer una sola vez en la colección.',
      ['INV-DC-02'],
    );
    return new DogCollection(
      ownerId,
      Object.freeze([...activeDogIds]),
      Object.freeze([...rememberedDogIds]),
    );
  }
  addDog(membership: DogMembership): DogCollection {
    requireRule(
      membership.ownerId === this.ownerId,
      'COLLECTION_OWNER_MISMATCH',
      'El perro debe ser del mismo propietario.',
      ['RN-DP-17', 'INV-DC-01'],
    );
    requireRule(
      ![...this.activeDogIds, ...this.rememberedDogIds].includes(membership.dogId),
      'DUPLICATE_DOG_REFERENCE',
      'El perro ya pertenece a la colección.',
      ['INV-DC-02'],
    );
    return this.with([...this.activeDogIds, membership.dogId], this.rememberedDogIds);
  }
  reorderDogs(order: readonly DogId[]): DogCollection {
    requireRule(
      order.length === this.activeDogIds.length &&
        new Set(order).size === order.length &&
        order.every((id) => this.activeDogIds.includes(id)),
      'INVALID_DOG_ORDER',
      'El orden debe ser una permutación exacta de los activos.',
      ['RN-DP-36', 'INV-DC-03'],
    );
    return this.with(order, this.rememberedDogIds);
  }
  rememberDog(id: DogId): DogCollection {
    requireRule(
      this.activeDogIds.includes(id),
      'TECH_ACTIVE_DOG_NOT_FOUND',
      'Perro activo ausente.',
    );
    return this.with(
      this.activeDogIds.filter((existing) => existing !== id),
      [...this.rememberedDogIds, id],
    );
  }
  returnDogToActiveEnd(id: DogId): DogCollection {
    requireRule(
      this.rememberedDogIds.includes(id),
      'TECH_REMEMBERED_DOG_NOT_FOUND',
      'Perro ausente en Recuerdos.',
    );
    return this.with(
      [...this.activeDogIds, id],
      this.rememberedDogIds.filter((existing) => existing !== id),
    );
  }
  removeDog(id: DogId): DogCollection {
    return this.with(
      this.activeDogIds.filter((existing) => existing !== id),
      this.rememberedDogIds.filter((existing) => existing !== id),
    );
  }
  private with(active: readonly DogId[], remembered: readonly DogId[]): DogCollection {
    return new DogCollection(
      this.ownerId,
      Object.freeze([...active]),
      Object.freeze([...remembered]),
    );
  }
}
