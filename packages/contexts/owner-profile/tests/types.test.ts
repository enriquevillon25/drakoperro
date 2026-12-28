import type {
  CurrentOwnerQueryV1,
  OwnerProfileCommandsV1,
  OwnerProfileQueriesV1,
  OwnerProfileViewV1,
  SelectResidenceCountryRequestV1,
  UpdateOwnerNameRequestV1,
} from '../src/contracts/index.js';
import type { OwnerIdentityLookup } from '../src/application/ports/owner-identity-lookup.js';
import type { OwnerProfileRepository } from '../src/application/ports/owner-profile-repository.js';

// Comprobaciones estáticas únicamente: no ejecutan consulta, autorización ni persistencia.
declare const profiles: OwnerProfileQueriesV1;
declare const owners: CurrentOwnerQueryV1;
declare const identity: OwnerIdentityLookup;
declare const commands: OwnerProfileCommandsV1;
declare const repository: OwnerProfileRepository;

// @ts-expect-error El propietario consultado se resuelve desde la identidad verificada.
void profiles.getMyProfile({ ownerId: 'another-owner' });
// @ts-expect-error El contrato entre contextos tampoco acepta un AccountId aportado por el cliente.
void owners.resolveCurrentOwner({ accountId: 'client-controlled' });
// @ts-expect-error El puerto utiliza el contrato de IA sin permitir suplantar el principal.
void identity.resolveCurrentPrincipal({ accountId: 'client-controlled' });

const profileWithoutCountry: OwnerProfileViewV1 = {
  ownerId: 'owner-reference',
  firstName: 'Nombre',
  lastName: 'Apellidos',
  country: null,
  revision: 'opaque-revision',
};
void profileWithoutCountry;
// @ts-expect-error La consulta de perfil no expone credenciales.
profileWithoutCountry.password;
// @ts-expect-error La lista de perros pertenece a Dog Profile, no a este modelo.
profileWithoutCountry.dogs;
// @ts-expect-error No hay fotografía de propietario en RN-OP-04.
profileWithoutCountry.photoUrl;
// @ts-expect-error El correo es de IA; no se convierte en atributo mutable de Owner Profile.
profileWithoutCountry.email;

// @ts-expect-error RN-OP-02 exige apellidos en los datos de un perfil completo.
const incompleteProfile: OwnerProfileViewV1 = {
  ownerId: 'owner',
  firstName: 'Nombre',
  country: null,
  revision: 'r',
};
void incompleteProfile;

const nameChange: UpdateOwnerNameRequestV1 = {
  firstName: 'Nombre',
  lastName: 'Apellidos',
  expectedRevision: 'opaque-revision',
};
void commands.updateMyName(nameChange);
const spoofedChange: UpdateOwnerNameRequestV1 = {
  ...nameChange,
  // @ts-expect-error La entrada publicada no permite elegir otro propietario.
  ownerId: 'another-owner',
};
void spoofedChange;
// @ts-expect-error Las ediciones deben presentar la revisión leída para detectar escrituras perdidas.
void commands.updateMyName({ firstName: 'Nombre', lastName: 'Apellidos' });

const selectCountry: SelectResidenceCountryRequestV1 = {
  country: { countryRef: 'catalog-reference-pending' },
  expectedRevision: 'opaque-revision',
};
void commands.selectMyResidenceCountry(selectCountry);
// @ts-expect-error Omitir país es no seleccionar; no envía un país ausente al comando de selección.
void commands.selectMyResidenceCountry({ country: null, expectedRevision: 'r' });
// @ts-expect-error Seleccionar país no incluye una zona horaria de cuidado ni reprograma avisos.
selectCountry.careTimeZone;

declare const state: Parameters<OwnerProfileRepository['saveChanges']>[0];
// @ts-expect-error Este puerto solo actualiza; null no es una revisión de inserción implícita.
void repository.saveChanges(state, null);
