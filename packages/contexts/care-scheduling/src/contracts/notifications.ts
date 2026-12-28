import type { ReminderReferenceV1 } from './reminder.js';
import type { CareInstantV1 } from './temporal.js';

/** CU-CS-09; RN-CS-13/14/15. Destino explícito; la selección global de perro no lo sustituye. */
export type CareNoticeDestinationV1 =
  | Readonly<{ kind: 'single'; reminder: ReminderReferenceV1 }>
  | Readonly<{
      kind: 'dog-summary';
      dogId: string;
      reminders: readonly [ReminderReferenceV1, ReminderReferenceV1, ...ReminderReferenceV1[]];
    }>;

/** Intención técnica de notificación local, no modelo de correo/SMS ni prueba de entrega. */
export interface DeviceCareNoticeV1 {
  readonly noticeRef: string;
  readonly at: CareInstantV1;
  readonly destination: CareNoticeDestinationV1;
  readonly displayTitle: string;
}

export type CareNotificationPermissionV1 = 'enabled' | 'disabled' | 'unknown';

export interface CurrentDeviceCareNotificationStateV1 {
  readonly permission: CareNotificationPermissionV1;
  readonly reconciliation: 'up-to-date' | 'pending' | 'unavailable';
}
