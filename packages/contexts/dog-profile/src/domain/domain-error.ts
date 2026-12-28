export type DogProfileRule =
  `RN-DP-${string}` | `INV-DP-${string}` | `INV-DC-${string}` | `INV-PS-${string}`;

/** Los códigos TECH son defensas técnicas; no se presentan como nuevas RN aprobadas. */
export class DomainError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly ruleRefs: readonly DogProfileRule[] = [],
  ) {
    super(message);
    this.name = 'DomainError';
    Object.freeze(this.ruleRefs);
  }
}

export function requireRule(
  condition: boolean,
  code: string,
  message: string,
  refs: readonly DogProfileRule[] = [],
): asserts condition {
  if (!condition) throw new DomainError(code, message, refs);
}
