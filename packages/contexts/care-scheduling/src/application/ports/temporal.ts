import type {
  CareDateV1,
  CareInstantV1,
  CareTimeV1,
  CareTimeZoneV1,
} from '../../contracts/temporal.js';

export interface CareClock {
  now(): CareInstantV1;
}

export type LocalCareTimeResolution =
  | Readonly<{ status: 'unique'; instant: CareInstantV1 }>
  | Readonly<{ status: 'seasonal-gap'; gapMinutes: number; shiftedByGap: CareInstantV1 }>
  | Readonly<{ status: 'seasonal-overlap'; first: CareInstantV1; second: CareInstantV1 }>
  | Readonly<{ status: 'invalid-zone' | 'unavailable' }>;

/** Capacidad temporal externa, no la política de dominio ni un SDK elegido.
 * RN-CS-69/70 solo se aplican a los casos estacionales; no reutilizarlos para viaje/cambio manual.
 */
export interface TimeZoneResolver {
  resolveLocal(
    date: CareDateV1,
    time: CareTimeV1,
    zone: CareTimeZoneV1,
  ): Promise<LocalCareTimeResolution>;
  represent(
    instant: CareInstantV1,
    displayZone: CareTimeZoneV1,
  ): Promise<
    | Readonly<{ status: 'represented'; date: CareDateV1; time: CareTimeV1 }>
    | Readonly<{ status: 'invalid-zone' | 'unavailable' }>
  >;
}

/** Inicialización de zona habitual o representación local. No muta programación por viajar el teléfono. */
export interface DeviceZoneQuery {
  currentZone(): CareTimeZoneV1;
}
