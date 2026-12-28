import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OwnerProfile } from '../dist/domain/aggregates/owner-profile.js';

const owner = {
  ownerId: 'owner',
  accountId: 'account',
  firstName: 'María',
  lastName: 'De la Cruz',
};

test('RN-OP-01: una identidad o asociación vacía se rechaza', () => {
  assert.throws(() => OwnerProfile.create({ ...owner, ownerId: '' }), {
    code: 'OWNER_ID_REQUIRED',
  });
  assert.throws(() => OwnerProfile.create({ ...owner, accountId: ' ' }), {
    code: 'ACCOUNT_ID_REQUIRED',
  });
});

test('RN-OP-02: nombre y apellidos son obligatorios al construir y editar', () => {
  const profile = OwnerProfile.create(owner);
  for (const field of ['firstName', 'lastName']) {
    const incomplete = { ...owner, [field]: ' ' };
    assert.throws(() => OwnerProfile.create(incomplete), { code: 'OWNER_NAME_REQUIRED' });
    assert.throws(() => profile.changeName(incomplete), { code: 'OWNER_NAME_REQUIRED' });
  }
  assert.deepEqual(profile.snapshot, { ...owner, country: null });
});

test('RN-OP-08: editar nombre preserva asociación y país y deja intacta la versión anterior', () => {
  const profile = OwnerProfile.create({ ...owner, country: { countryRef: 'country' } });
  const updated = profile.changeName({
    firstName: 'Ana María',
    lastName: 'De la Cruz',
    accountId: 'other-account',
  });
  assert.deepEqual(updated.snapshot, { ...profile.snapshot, firstName: 'Ana María' });
  assert.equal(profile.snapshot.firstName, 'María');
});

test('RN-OP-03/09/10: el perfil admite país ausente y una selección posterior', () => {
  const profile = OwnerProfile.create(owner);
  const country = { countryRef: 'country' };
  const updated = profile.selectResidenceCountry(country);
  country.countryRef = 'another-country';

  assert.equal(profile.snapshot.country, null);
  assert.deepEqual(updated.snapshot, { ...owner, country: { countryRef: 'country' } });
  assert.deepEqual(updated.selectResidenceCountry(country).snapshot, { ...owner, country });
  assert.throws(() => updated.selectResidenceCountry({ countryRef: '' }), {
    code: 'COUNTRY_REFERENCE_REQUIRED',
  });
});
