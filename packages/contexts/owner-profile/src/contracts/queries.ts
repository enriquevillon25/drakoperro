import type {
  CurrentOwnerReferenceV1,
  OwnerProfileAccessFailureV1,
  OwnerProfileViewV1,
} from './profile.js';

export type MyOwnerProfileResultV1 =
  Readonly<{ status: 'found'; profile: OwnerProfileViewV1 }> | OwnerProfileAccessFailureV1;

/** CU-OP-01. Ámbito de petición autenticada: el cliente no escoge un propietario. */
export interface OwnerProfileQueriesV1 {
  getMyProfile(): Promise<MyOwnerProfileResultV1>;
}

export type CurrentOwnerResultV1 =
  Readonly<{ status: 'resolved'; owner: CurrentOwnerReferenceV1 }> | OwnerProfileAccessFailureV1;

/** DDD-REL-01/02: contrato candidato entre módulos, ligado a la petición verificada. */
export interface CurrentOwnerQueryV1 {
  resolveCurrentOwner(): Promise<CurrentOwnerResultV1>;
}
