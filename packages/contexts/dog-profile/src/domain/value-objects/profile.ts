import { requireRule } from '../domain-error.js';
import type { BreedId } from './identifiers.js';

export type BreedSelection =
  | Readonly<{ kind: 'identified'; breedId: BreedId }>
  | Readonly<{ kind: 'mixed' }>
  | Readonly<{ kind: 'unknown' }>;
export function breedSelection(value: BreedSelection): BreedSelection {
  requireRule(
    ['identified', 'mixed', 'unknown'].includes(value.kind),
    'DOG_BREED_REQUIRED',
    'Raza, mestizo o desconocida requeridos.',
    ['RN-DP-02', 'RN-DP-04'],
  );
  if (value.kind === 'identified') {
    requireRule(
      typeof value.breedId === 'string' && value.breedId.length > 0,
      'DOG_BREED_REQUIRED',
      'Falta referencia de raza.',
      ['RN-DP-02'],
    );
    return Object.freeze({ kind: value.kind, breedId: value.breedId });
  }
  return Object.freeze({ kind: value.kind });
}

/** Representación técnica provisional; unknown expresa desconocido, no ausencia. */
export type DogSex = 'male' | 'female' | 'unknown';
export type Sociability = 'not-sociable' | 'slightly-sociable' | 'sociable' | 'very-sociable';
export type ActivityLevel = 'low' | 'moderate' | 'high';
export type NeuteringStatus = 'yes' | 'no' | 'unknown';

export interface DogBehavior {
  readonly activityLevel: ActivityLevel | null;
  /** Etiquetas libres: el catálogo propuesto no se promueve a catálogo aprobado. */
  readonly temperaments: readonly string[];
  readonly sociabilityWithPeople: Sociability | null;
  readonly sociabilityWithDogs: Sociability | null;
}
const sociabilities: readonly Sociability[] = [
  'not-sociable',
  'slightly-sociable',
  'sociable',
  'very-sociable',
];
export function dogBehavior(value: DogBehavior): DogBehavior {
  requireRule(
    value.temperaments.length <= 3,
    'TOO_MANY_TEMPERAMENTS',
    'Máximo tres temperamentos.',
    ['RN-DP-50'],
  );
  requireRule(
    value.activityLevel === null || ['low', 'moderate', 'high'].includes(value.activityLevel),
    'TECH_INVALID_ACTIVITY',
    'Actividad desconocida.',
  );
  for (const sociability of [value.sociabilityWithPeople, value.sociabilityWithDogs]) {
    requireRule(
      sociability === null || sociabilities.includes(sociability),
      'INVALID_SOCIABILITY',
      'Sociabilidad inválida.',
      ['RN-DP-46', 'RN-DP-51'],
    );
  }
  return Object.freeze({ ...value, temperaments: Object.freeze([...value.temperaments]) });
}

export class PositiveHeight {
  private constructor(private readonly value: number) {
    Object.freeze(this);
  }
  get centimeters(): number {
    return this.value;
  }
  static inCentimeters(value: number): PositiveHeight {
    requireRule(
      Number.isFinite(value) && value > 0,
      'HEIGHT_MUST_BE_POSITIVE',
      'La altura debe ser positiva.',
      ['RN-DP-07', 'INV-DP-05'],
    );
    return new PositiveHeight(value);
  }
}

export interface PhysicalCharacteristics {
  readonly height: PositiveHeight | null;
  readonly size: string | null;
  readonly colors: readonly string[];
  readonly coat: string | null;
}
export function physicalCharacteristics(value: PhysicalCharacteristics): PhysicalCharacteristics {
  return Object.freeze({ ...value, colors: Object.freeze([...value.colors]) });
}

/** El tipo solo puede estar presente cuando hay discapacidad (INV-DP-10). */
export type DisabilityInformation =
  | Readonly<{ status: 'unknown' | 'no'; type: null; specialCare: string | null }>
  | Readonly<{ status: 'yes'; type: string | null; specialCare: string | null }>;
export function disabilityInformation(value: DisabilityInformation): DisabilityInformation {
  requireRule(
    ['yes', 'no', 'unknown'].includes(value.status),
    'TECH_INVALID_DISABILITY',
    'Estado de discapacidad inválido.',
  );
  requireRule(
    value.type === null || value.status === 'yes',
    'DISABILITY_TYPE_WITHOUT_DISABILITY',
    'El tipo requiere discapacidad indicada.',
    ['RN-DP-14', 'INV-DP-10'],
  );
  return Object.freeze({ ...value });
}
