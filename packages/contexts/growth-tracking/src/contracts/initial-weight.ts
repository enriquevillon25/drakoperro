import type { WeightInKilogramsV1 } from './weight.js';

/** DDD-REL-03; RN-DP-08. Datos candidatos para la futura coordinación al finalizar el alta.
 * Se prepara solo si hay peso inicial. No es un comando de guardado ni certifica un commit.
 */
export interface InitialWeightContributionV1 {
  readonly dogId: string;
  readonly weight: WeightInKilogramsV1;
  /** Correlación técnica del mismo intento durante reintentos, sin actuar como autorización. */
  readonly operationRef: string;
}
