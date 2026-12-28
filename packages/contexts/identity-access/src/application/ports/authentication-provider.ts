import type {
  FederatedFlowReferenceV1,
  FederatedStartResultV1,
  PasswordSignInRequestV1,
  SignInMethodV1,
} from '../../contracts/index.js';

/** Resultado del proveedor/adaptador verificado; AccountId ya traducido al lenguaje Drako. */
export interface CredentialAccountEvidence {
  readonly accountId: string;
  readonly method: SignInMethodV1;
  readonly emailVerification: 'verified' | 'unverified' | 'unknown';
  /** Versión del verificador comprobado por el proveedor local; no procede del cliente. */
  readonly credentialRevision?: string;
}

export type CredentialCheckResult =
  | Readonly<{ status: 'accepted'; account: CredentialAccountEvidence }>
  | Readonly<{ status: 'rejected' | 'unavailable' }>
  | Readonly<{ status: 'original-method-required'; method: SignInMethodV1 }>;

/** Puerto privado candidato. El SDK, protocolo y traducción de sujetos externos pertenecen al adaptador. */
export interface AuthenticationProviderPort {
  verifyPassword(request: PasswordSignInRequestV1): Promise<CredentialCheckResult>;
  beginFederation(provider: FederatedFlowReferenceV1['provider']): Promise<FederatedStartResultV1>;
  /** Valida evidencia real del callback, proveedor y correlación; rechaza una referencia sin prueba. */
  verifyFederatedCallback(flow: FederatedFlowReferenceV1): Promise<CredentialCheckResult>;
}
