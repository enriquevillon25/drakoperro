import type { DogName } from '../value-objects/dog-name.js';
import type { DogPhoto } from '../entities/dog-photo.js';
import { requireRule } from '../domain-error.js';
import type { DogId, OwnerId, PhotoId } from '../value-objects/identifiers.js';
import type { LocalDate } from '../value-objects/local-date.js';
import {
  breedSelection,
  disabilityInformation,
  dogBehavior,
  physicalCharacteristics,
} from '../value-objects/profile.js';
import type {
  BreedSelection,
  DisabilityInformation,
  DogBehavior,
  DogSex,
  NeuteringStatus,
  PhysicalCharacteristics,
} from '../value-objects/profile.js';

export interface DogState {
  readonly id: DogId;
  readonly ownerId: OwnerId;
  readonly name: DogName;
  readonly breed: BreedSelection;
  readonly sex: DogSex;
  readonly birthDate: LocalDate | null;
  readonly deathDate: LocalDate | null;
  readonly physical: PhysicalCharacteristics;
  readonly behavior: DogBehavior;
  readonly disability: DisabilityInformation;
  readonly neutering: NeuteringStatus;
  readonly profilePhoto: DogPhoto | null;
  readonly gallery: readonly DogPhoto[];
}

export interface RegisterDog {
  readonly id: DogId;
  readonly ownerId: OwnerId;
  readonly name: DogName;
  readonly breed: BreedSelection;
  readonly sex: DogSex;
  readonly birthDate?: LocalDate | null;
}

/** Agregado inmutable: un comando rechazado no altera ninguna versión previa. */
export class Dog {
  private constructor(private readonly state: DogState) {
    Object.freeze(this);
  }

  static register(input: RegisterDog, today: LocalDate): Dog {
    requireRule(
      input.id.length > 0 && input.ownerId.length > 0,
      'DOG_IDENTITY_REQUIRED',
      'Identidad y propietario obligatorios.',
      ['INV-DP-01', 'INV-DP-02'],
    );
    requireRule(
      ['male', 'female', 'unknown'].includes(input.sex),
      'DOG_SEX_REQUIRED',
      'Sexo requerido.',
      ['RN-DP-02'],
    );
    const state: DogState = {
      id: input.id,
      ownerId: input.ownerId,
      name: input.name,
      breed: breedSelection(input.breed),
      sex: input.sex,
      birthDate: input.birthDate ?? null,
      deathDate: null,
      physical: physicalCharacteristics({ height: null, size: null, colors: [], coat: null }),
      behavior: dogBehavior({
        activityLevel: null,
        temperaments: [],
        sociabilityWithPeople: null,
        sociabilityWithDogs: null,
      }),
      disability: disabilityInformation({ status: 'unknown', type: null, specialCare: null }),
      neutering: 'unknown',
      profilePhoto: null,
      gallery: Object.freeze([]),
    };
    Dog.validateDates(state, today);
    return new Dog(Object.freeze(state));
  }

  get snapshot(): DogState {
    return this.state;
  }
  get isRemembered(): boolean {
    return this.state.deathDate !== null;
  }

  changeName(name: DogName): Dog {
    return this.with({ name });
  }
  changeBreed(breed: BreedSelection): Dog {
    return this.with({ breed: breedSelection(breed) });
  }
  changeSex(sex: DogSex): Dog {
    requireRule(
      ['male', 'female', 'unknown'].includes(sex),
      'DOG_SEX_REQUIRED',
      'Sexo requerido.',
      ['RN-DP-02'],
    );
    return this.with({ sex });
  }
  changeBirthDate(birthDate: LocalDate | null, today: LocalDate): Dog {
    Dog.validateDates({ birthDate, deathDate: this.state.deathDate }, today);
    return this.with({ birthDate });
  }
  updatePhysicalCharacteristics(value: PhysicalCharacteristics): Dog {
    return this.with({ physical: physicalCharacteristics(value) });
  }
  updateBehavior(value: DogBehavior): Dog {
    return this.with({ behavior: dogBehavior(value) });
  }
  updateDisability(value: DisabilityInformation): Dog {
    return this.with({ disability: disabilityInformation(value) });
  }
  changeNeuteringStatus(neutering: NeuteringStatus): Dog {
    requireRule(
      ['yes', 'no', 'unknown'].includes(neutering),
      'TECH_INVALID_NEUTERING',
      'Estado inválido.',
    );
    return this.with({ neutering });
  }
  changeProfilePhoto(photo: DogPhoto): Dog {
    return this.with({ profilePhoto: photo });
  }
  removeProfilePhoto(): Dog {
    return this.with({ profilePhoto: null });
  }
  addGalleryPhoto(photo: DogPhoto): Dog {
    requireRule(this.state.gallery.length < 5, 'GALLERY_LIMIT', 'Máximo cinco fotos adicionales.', [
      'RN-DP-21',
      'INV-DP-06',
    ]);
    requireRule(
      !this.state.gallery.some((existing) => existing.id === photo.id),
      'TECH_DUPLICATE_PHOTO_ID',
      'Identidad de foto ya presente.',
    );
    return this.with({ gallery: Object.freeze([...this.state.gallery, photo]) });
  }
  removeGalleryPhoto(id: PhotoId): Dog {
    return this.with({
      gallery: Object.freeze(this.state.gallery.filter((photo) => photo.id !== id)),
    });
  }
  registerDeath(deathDate: LocalDate, today: LocalDate): Dog {
    requireRule(
      this.state.deathDate === null,
      'TECH_USE_DEATH_CORRECTION',
      'Use la corrección para una fecha ya registrada.',
    );
    return this.withDeathDate(deathDate, today);
  }
  correctDeathDate(deathDate: LocalDate, today: LocalDate): Dog {
    requireRule(
      this.state.deathDate !== null,
      'TECH_NO_DEATH_TO_CORRECT',
      'No existe fecha que corregir.',
    );
    return this.withDeathDate(deathDate, today);
  }
  removeDeathDate(): Dog {
    return this.with({ deathDate: null });
  }

  private withDeathDate(deathDate: LocalDate, today: LocalDate): Dog {
    Dog.validateDates({ birthDate: this.state.birthDate, deathDate }, today);
    return this.with({ deathDate });
  }
  private with(change: Partial<Omit<DogState, 'id' | 'ownerId'>>): Dog {
    return new Dog(Object.freeze({ ...this.state, ...change }));
  }
  private static validateDates(
    dates: Pick<DogState, 'birthDate' | 'deathDate'>,
    today: LocalDate,
  ): void {
    requireRule(
      dates.birthDate === null || !dates.birthDate.isAfter(today),
      'FUTURE_BIRTH_DATE',
      'Nacimiento no puede ser futuro.',
      ['RN-DP-06', 'INV-DP-04'],
    );
    requireRule(
      dates.deathDate === null || !dates.deathDate.isAfter(today),
      'FUTURE_DEATH_DATE',
      'Fallecimiento no puede ser futuro.',
      ['RN-DP-15', 'INV-DP-08'],
    );
    requireRule(
      dates.deathDate === null ||
        dates.birthDate === null ||
        !dates.deathDate.isBefore(dates.birthDate),
      'DEATH_BEFORE_BIRTH',
      'Fallecimiento anterior al nacimiento.',
      ['RN-DP-15', 'INV-DP-07'],
    );
  }
}
