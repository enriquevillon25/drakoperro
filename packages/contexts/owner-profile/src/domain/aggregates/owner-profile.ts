import { OwnerProfileError } from '../owner-profile-error.js';
import { accountId, ownerId } from '../value-objects/identifiers.js';
import type { AccountId, OwnerId } from '../value-objects/identifiers.js';

export interface OwnerName {
  readonly firstName: string;
  readonly lastName: string;
}

export interface ResidenceCountry {
  readonly countryRef: string;
}

export interface OwnerProfileState extends OwnerName {
  readonly ownerId: OwnerId;
  readonly accountId: AccountId;
  readonly country: ResidenceCountry | null;
}

export interface OwnerProfileData extends OwnerName {
  readonly ownerId: string;
  readonly accountId: string;
  readonly country?: ResidenceCountry | null;
}

export class OwnerProfile {
  private constructor(private readonly state: OwnerProfileState) {
    Object.freeze(this);
  }

  /** Construye el agregado y valida sus invariantes locales. */
  static create(data: OwnerProfileData): OwnerProfile {
    const name = validateName(data);
    const country = data.country == null ? null : validateCountry(data.country);
    return new OwnerProfile(
      Object.freeze({
        ownerId: ownerId(data.ownerId),
        accountId: accountId(data.accountId),
        ...name,
        country,
      }),
    );
  }

  get snapshot(): OwnerProfileState {
    return this.state;
  }

  /** RN-OP-02/08. La edición conserva identidad, asociación y país. */
  changeName(name: OwnerName): OwnerProfile {
    return new OwnerProfile(Object.freeze({ ...this.state, ...validateName(name) }));
  }

  /** RN-OP-03/08/09/10. La ausencia inicial se conserva hasta que se seleccione un país. */
  selectResidenceCountry(country: ResidenceCountry): OwnerProfile {
    return new OwnerProfile(Object.freeze({ ...this.state, country: validateCountry(country) }));
  }
}

function validateName({ firstName, lastName }: OwnerName): OwnerName {
  if (
    typeof firstName !== 'string' ||
    firstName.trim().length === 0 ||
    typeof lastName !== 'string' ||
    lastName.trim().length === 0
  ) {
    throw new OwnerProfileError('OWNER_NAME_REQUIRED', 'Nombre y apellidos obligatorios.');
  }
  return { firstName, lastName };
}

function validateCountry({ countryRef }: ResidenceCountry): ResidenceCountry {
  if (typeof countryRef !== 'string' || countryRef.trim().length === 0) {
    throw new OwnerProfileError('COUNTRY_REFERENCE_REQUIRED', 'Falta la referencia del país.');
  }
  return Object.freeze({ countryRef });
}
