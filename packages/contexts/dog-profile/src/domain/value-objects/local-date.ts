import { requireRule } from '../domain-error.js';

/** Fecha civil gregoriana. No es un instante ni cambia con la zona del dispositivo. */
export class LocalDate {
  private constructor(private readonly raw: string) {
    Object.freeze(this);
  }
  get value(): string {
    return this.raw;
  }

  static parse(value: string): LocalDate {
    requireRule(/^\d{4}-\d{2}-\d{2}$/.test(value), 'TECH_INVALID_DATE', 'Se requiere YYYY-MM-DD.');
    const year = Number(value.slice(0, 4));
    const month = Number(value.slice(5, 7));
    const day = Number(value.slice(8, 10));
    const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
    const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];
    requireRule(
      year >= 1 && days !== undefined && day >= 1 && day <= days,
      'TECH_INVALID_DATE',
      'Fecha de calendario inexistente.',
    );
    return new LocalDate(value);
  }

  isAfter(other: LocalDate): boolean {
    return this.raw > other.raw;
  }
  isBefore(other: LocalDate): boolean {
    return this.raw < other.raw;
  }
}
