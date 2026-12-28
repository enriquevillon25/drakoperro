import type {
  InitialWeightContributionV1,
  LatestWeightQueryV1,
  LatestWeightResultV1,
} from '../src/contracts/index.js';
import type { GrowthTrackingSharedWeightAccess } from '../src/application/ports/access.js';

// Comprobaciones estáticas. La validación del peso, el orden y el guardado requieren implementación.
declare const latest: LatestWeightQueryV1;
declare const sharing: GrowthTrackingSharedWeightAccess;

void latest.getMyDogLatestWeight('dog-reference');
// @ts-expect-error El perfil consultado no admite un OwnerId aportado como prueba de acceso.
void latest.getMyDogLatestWeight('dog-reference', { ownerId: 'another-owner' });
const empty: Extract<LatestWeightResultV1, { status: 'no-measurements' }> = {
  // @ts-expect-error Un fallo de lectura no representa una ausencia confirmada de mediciones.
  status: 'unavailable',
};
void empty;

const contribution: InitialWeightContributionV1 = {
  dogId: 'dog-reference',
  weight: { kilograms: '12.345' },
  operationRef: 'same-onboarding-operation',
};
void contribution;
const inventedDate: InitialWeightContributionV1 = {
  ...contribution,
  // @ts-expect-error La fecha de medición no está decidida; el alta no la supone.
  measuredOn: 'example-date',
};
void inventedDate;

void sharing.authorizeRead('authorized-link-token', 'weight');
// @ts-expect-error Compartir el perfil no equivale a autorizar la sección de peso.
void sharing.authorizeRead('profile-link-token', 'profile');
