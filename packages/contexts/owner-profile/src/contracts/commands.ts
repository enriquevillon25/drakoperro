import type {
  OwnerProfileAccessFailureV1,
  OwnerProfileViewV1,
  ResidenceCountryReferenceV1,
} from './profile.js';

/** CU-OP-02; RN-OP-02/08. Sin IDs de actor ni cambios implícitos de país. */
export interface UpdateOwnerNameRequestV1 {
  readonly firstName: string;
  readonly lastName: string;
  readonly expectedRevision: string;
}

/** CU-OP-03/04; RN-OP-03/08/09. Omitir la selección no envía este comando. */
export interface SelectResidenceCountryRequestV1 {
  readonly country: ResidenceCountryReferenceV1;
  readonly expectedRevision: string;
}

export type OwnerProfileChangeResultV1 =
  | Readonly<{ status: 'updated'; profile: OwnerProfileViewV1 }>
  | Readonly<{ status: 'invalid-input' | 'conflict' }>
  | OwnerProfileAccessFailureV1;

/** Operaciones del propietario corriente. La selección de país queda pendiente de catálogo. */
export interface OwnerProfileCommandsV1 {
  updateMyName(request: UpdateOwnerNameRequestV1): Promise<OwnerProfileChangeResultV1>;
  selectMyResidenceCountry(
    request: SelectResidenceCountryRequestV1,
  ): Promise<OwnerProfileChangeResultV1>;
}
