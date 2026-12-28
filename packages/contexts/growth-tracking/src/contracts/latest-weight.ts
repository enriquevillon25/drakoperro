import type { WeightInKilogramsV1 } from './weight.js';

export type LatestWeightResultV1 =
  | Readonly<{ status: 'found'; weight: WeightInKilogramsV1 }>
  | Readonly<{ status: 'no-measurements' }>
  | Readonly<{ status: 'anonymous' | 'denied' | 'unavailable' }>;

/** RN-DP-09 y RN-DP-69. Consulta del propietario verificado para la proyección del perfil.
 * La aplicación resolverá identidad y autorización; el criterio exacto de «última» está pendiente.
 */
export interface LatestWeightQueryV1 {
  getMyDogLatestWeight(dogId: string): Promise<LatestWeightResultV1>;
}
