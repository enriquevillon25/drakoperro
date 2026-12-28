import type { HealthRecordsCalendarQueriesV1 } from '@drako/health-records/contracts';
import type {
  NextDueQueryV1,
  PreventiveCareCalendarQueriesV1,
} from '@drako/preventive-care/contracts';
import type { PreventiveOriginReferenceV1 } from '../../contracts/reminder.js';
import type { CareDateV1 } from '../../contracts/temporal.js';

export type HealthCalendarOriginQuery = HealthRecordsCalendarQueriesV1;
export type PreventiveCalendarOriginQuery = PreventiveCareCalendarQueriesV1;
export type PreventiveNextDueQuery = NextDueQueryV1;

/** Traducción candidata a una previsión identificable, no al valor de fecha ni a recordRevision. */
export interface ResolvedPreventiveForecast {
  readonly origin: PreventiveOriginReferenceV1;
  readonly originRevision: string;
  readonly forecastRef: string;
  readonly date: CareDateV1;
}

/** Identidad/época de previsión y su protocolo con PC siguen pendientes; no hay resolved ficticio. */
export interface PreventiveForecastAuthority {
  resolveCurrent(
    origin: PreventiveOriginReferenceV1,
  ): Promise<
    | Readonly<{ status: 'resolved'; forecast: ResolvedPreventiveForecast }>
    | Readonly<{ status: 'no-next-date' | 'denied' | 'not-found' | 'unavailable' }>
  >;
}
