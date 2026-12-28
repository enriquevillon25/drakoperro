import type {
  CareNotificationPermissionV1,
  DeviceCareNoticeV1,
} from '../../contracts/notifications.js';

export interface AuthorizedCareDevice {
  readonly accountId: string;
  readonly deviceRef: string;
  readonly sessionRef: string;
  readonly notifications: 'enabled';
}

/** RN-CS-68: todos los dispositivos con sesión y permiso; no hay principal. */
export interface CareDeviceDirectory {
  listEligible(
    accountId: string,
  ): Promise<
    | Readonly<{ status: 'found'; devices: readonly AuthorizedCareDevice[] }>
    | Readonly<{ status: 'unavailable' }>
  >;
}

export interface DeviceCareNotificationPlan {
  readonly accountId: string;
  readonly deviceRef: string;
  readonly planRevision: string;
  readonly notices: readonly DeviceCareNoticeV1[];
}

/** Puerto del futuro adaptador del dispositivo. No selecciona Expo Notifications ni proveedor push. */
export interface DeviceNotificationScheduler {
  permission(): Promise<CareNotificationPermissionV1>;
  /** Reconciliar solo avisos propios de cuenta/dispositivo; deduplicar noticeRef y rechazar plan obsoleto.
   * RN-CS-56/57: lo ya programado funciona offline; cambios remotos solo al sincronizar.
   * applied acredita programación local, nunca que el sistema operativo entregó el aviso.
   */
  reconcile(
    plan: DeviceCareNotificationPlan,
  ): Promise<
    | Readonly<{ status: 'applied'; planRevision: string }>
    | Readonly<{ status: 'permission-disabled' | 'stale-plan' | 'incomplete' | 'unavailable' }>
  >;
}
