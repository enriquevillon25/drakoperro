import { requireRule } from '../domain-error.js';

export class DogName {
  private constructor(private readonly raw: string) {
    Object.freeze(this);
  }
  get value(): string {
    return this.raw;
  }
  static create(value: string): DogName {
    requireRule(
      typeof value === 'string' && value.length > 0,
      'DOG_NAME_REQUIRED',
      'El nombre es obligatorio.',
      ['RN-DP-02', 'INV-DP-03'],
    );
    // No trim, lowercase, límite 120 ni normalización Unicode: no aprobados para DP.
    return new DogName(value);
  }
  equals(other: DogName): boolean {
    return this.value === other.value;
  }
}
