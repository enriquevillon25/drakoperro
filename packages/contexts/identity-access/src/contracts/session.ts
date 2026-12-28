import type { SessionViewV1 } from './identity.js';

export type CurrentSessionResultV1 =
  | Readonly<{ status: 'authenticated'; session: SessionViewV1 }>
  | Readonly<{ status: 'anonymous' | 'unavailable' }>;

/** CU-IA-09; RN-IA-07/08. Restaurar requiere confirmar vigencia, no leer solo datos locales. */
export interface SessionQueriesV1 {
  restoreSession(): Promise<CurrentSessionResultV1>;
}

export type CurrentPrincipalResultV1 =
  | Readonly<{ status: 'authenticated'; accountId: string; emailVerified: true }>
  | Readonly<{ status: 'anonymous' | 'unavailable' }>;

/** Contrato entre contextos, ligado a una petición verificada. No recibe un AccountId del cliente. */
export interface CurrentPrincipalQueryV1 {
  resolveCurrentPrincipal(): Promise<CurrentPrincipalResultV1>;
}
