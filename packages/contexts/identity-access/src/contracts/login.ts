import type {
  FederatedFlowReferenceV1,
  FederatedProviderV1,
  LoginContinuationV1,
  SessionViewV1,
  SignInMethodV1,
} from './identity.js';

/** Dato efímero de entrada. El adaptador futuro debe excluirlo de logs, eventos y persistencia cliente. */
export interface PasswordSignInRequestV1 {
  readonly email: string;
  readonly password: string;
}

export type SignInResultV1 =
  | Readonly<{ status: 'authenticated'; session: SessionViewV1 }>
  | Readonly<{
      status: 'requires-email-verification';
      continuation: Extract<LoginContinuationV1, { purpose: 'email-verification' }>;
    }>
  | Readonly<{
      status: 'requires-original-method';
      method: SignInMethodV1;
      continuation: Extract<LoginContinuationV1, { purpose: 'original-method' }>;
    }>
  | Readonly<{ status: 'rejected' | 'cancelled' | 'unavailable' }>;

export type FederatedStartResultV1 =
  | Readonly<{ status: 'interaction-required'; flow: FederatedFlowReferenceV1 }>
  | Readonly<{ status: 'cancelled' | 'unavailable' }>;

export type SignOutResultV1 =
  Readonly<{ status: 'signed-out' }> | Readonly<{ status: 'unavailable' }>;

/** Operaciones lógicas propuestas; no son endpoints HTTP ni una implementación de OAuth. */
export interface IdentityAccessCommandsV1 {
  // CU-IA-06; RN-IA-01/02. La política de credenciales se ejecuta en el host confiable.
  signInWithPassword(request: PasswordSignInRequestV1): Promise<SignInResultV1>;
  // CU-IA-07/08. Los adaptadores de plataforma gestionarán navegación/SDK y reanudación.
  beginFederatedSignIn(provider: FederatedProviderV1): Promise<FederatedStartResultV1>;
  /** Requiere callback validado y vinculado al flujo; el ID enviado solo no autoriza acceso. */
  completeFederatedSignIn(flow: FederatedFlowReferenceV1): Promise<SignInResultV1>;
  // CU-IA-10; RN-IA-08. Actúa sobre la sesión verificada del contexto de la petición.
  signOut(): Promise<SignOutResultV1>;
}
