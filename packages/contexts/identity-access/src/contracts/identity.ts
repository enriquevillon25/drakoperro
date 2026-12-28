/** Lenguaje publicado candidato v1. Tipos serializables; no prueban autenticidad por sí solos. */
export type SignInMethodV1 = 'password' | 'google' | 'apple';
export type FederatedProviderV1 = Exclude<SignInMethodV1, 'password'>;

export interface SessionViewV1 {
  readonly accountId: string;
  /** Referencia administrativa no secreta; nunca equivale a un bearer o cookie de sesión. */
  readonly sessionRef: string;
  readonly emailVerified: true;
}

/** Correlación de una interacción. Poseer este ID no acredita identidad. */
export interface FederatedFlowReferenceV1 {
  readonly flowId: string;
  readonly provider: FederatedProviderV1;
}

export type LoginContinuationV1 =
  | Readonly<{ purpose: 'email-verification'; continuationRef: string }>
  | Readonly<{ purpose: 'original-method'; continuationRef: string }>;
