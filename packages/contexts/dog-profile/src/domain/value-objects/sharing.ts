import { requireRule } from '../domain-error.js';

export class Instant {
  private constructor(private readonly value: number) {
    Object.freeze(this);
  }
  get epochMilliseconds(): number {
    return this.value;
  }
  static fromEpochMilliseconds(value: number): Instant {
    requireRule(
      Number.isSafeInteger(value),
      'TECH_INVALID_INSTANT',
      'Instante entero seguro requerido.',
    );
    return new Instant(value);
  }
}

export type SharedSection = 'profile' | 'health' | 'preventive-care' | 'weight' | 'photographs';
const sections: readonly SharedSection[] = [
  'profile',
  'health',
  'preventive-care',
  'weight',
  'photographs',
];
export class AllowedSections {
  private constructor(private readonly sections: readonly SharedSection[]) {
    Object.freeze(this);
  }
  get values(): readonly SharedSection[] {
    return this.sections;
  }
  static create(values: readonly SharedSection[]): AllowedSections {
    requireRule(
      values.length > 0 && values.every((value) => sections.includes(value)),
      'SHARE_SECTIONS_REQUIRED',
      'Al menos una sección completa válida.',
      ['RN-DP-37', 'INV-PS-02'],
    );
    return new AllowedSections(Object.freeze([...new Set(values)]));
  }
  contains(section: SharedSection): boolean {
    return this.values.includes(section);
  }
}
