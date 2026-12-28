import type { CareCalendarRequestV1, CareCalendarEntryV1 } from '../../contracts/calendar.js';
import type { ReminderReferenceV1, VersionedReminderV1 } from '../../contracts/reminder.js';

/** Cuenta de copia previamente sincronizada. No concede autorización remota por ser un string. */
export interface SynchronizedCareScope {
  readonly accountId: string;
}

/** RN-CS-54/55: solo lectura, sin cola de escrituras offline. Retención/invalidación pendientes. */
export interface SynchronizedCareScheduling {
  readCalendar(
    scope: SynchronizedCareScope,
    request: CareCalendarRequestV1,
  ): Promise<
    | Readonly<{ status: 'found'; entries: readonly CareCalendarEntryV1[] }>
    | Readonly<{ status: 'not-synchronized' | 'unavailable' }>
  >;
  readReminder(
    scope: SynchronizedCareScope,
    reminder: ReminderReferenceV1,
  ): Promise<
    | Readonly<{ status: 'found'; stored: VersionedReminderV1 }>
    | Readonly<{ status: 'not-synchronized' | 'unavailable' }>
  >;
}
