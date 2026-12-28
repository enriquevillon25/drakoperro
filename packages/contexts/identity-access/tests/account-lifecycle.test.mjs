import assert from 'node:assert/strict';
import { test } from 'node:test';
import { preparePasswordRegistration, createPasswordRecovery } from '../dist/application/index.js';

const policy = { termsVersion: 'test-terms-v1', privacyVersion: 'test-privacy-v1' };
const input = {
  email: 'Owner@drako.test',
  password: 'abcdefgh',
  consent: { ...policy, termsAccepted: true, privacyAcknowledged: true },
};

test('RN-IA-04: mínimo ocho puntos de código y ninguna exigencia de composición', () => {
  for (const password of ['abcdefgh', '        ', '🐶🐶🐶🐶🐶🐶🐶🐶']) {
    const result = preparePasswordRegistration({ ...input, password }, policy);
    assert.equal(result.status, 'ready');
    assert.equal(result.registration.password, password);
    assert.equal(result.registration.email, input.email);
  }
  for (const password of ['', '1234567', '🐶🐶🐶🐶']) {
    assert.deepEqual(preparePasswordRegistration({ ...input, password }, policy), {
      status: 'invalid-input',
      field: 'password',
    });
  }
});

test('El registro conserva correo exacto y exige la aceptación de las versiones configuradas', () => {
  for (const email of ['otro@drako.test,Owner@drako.test', ' Owner@drako.test', 'sin-arroba']) {
    assert.deepEqual(preparePasswordRegistration({ ...input, email }, policy), {
      status: 'invalid-input',
      field: 'email',
    });
  }
  for (const consent of [
    { ...input.consent, termsAccepted: false },
    { ...input.consent, privacyAcknowledged: false },
    { ...input.consent, termsVersion: 'old' },
  ]) {
    assert.deepEqual(preparePasswordRegistration({ ...input, consent }, policy), {
      status: 'invalid-input',
      field: 'consent',
    });
  }
});

test('La recuperación no entrega referencias de sesión ni expone códigos en su respuesta', async () => {
  const messages = [];
  const recoveryRef = 'r'.repeat(43);
  const app = createPasswordRecovery({
    authority: {
      async issue() {
        return {
          status: 'issued',
          recoveryRef,
          message: { email: 'owner@drako.test', code: '012345', expiresAt: '2027-01-01T00:00:00Z' },
        };
      },
      async confirm() {
        return { status: 'rejected' };
      },
      async reset() {
        return { status: 'password-reset' };
      },
    },
    delivery: {
      async deliver(message) {
        messages.push(message);
        return 'accepted';
      },
    },
  });
  assert.deepEqual(await app.requestCode({ email: 'owner@drako.test' }), {
    status: 'accepted',
    recoveryRef,
  });
  assert.equal(messages[0].code, '012345');
  assert.deepEqual(await app.confirmCode({ recoveryRef, code: '12345' }), {
    status: 'invalid-input',
  });
  assert.deepEqual(await app.resetPassword({ resetRef: recoveryRef, newPassword: 'short' }), {
    status: 'invalid-password',
  });
});

test('La espera de reenvío no vuelve a llamar al transporte y un fallo no confirma envío', async () => {
  let calls = 0;
  const dependencies = {
    authority: {
      async issue() {
        return { status: 'continued', recoveryRef: 'r'.repeat(43) };
      },
    },
    delivery: {
      async deliver() {
        calls += 1;
        return 'unavailable';
      },
    },
  };
  const app = createPasswordRecovery(dependencies);
  assert.equal((await app.requestCode({ email: 'owner@drako.test' })).status, 'accepted');
  assert.equal(calls, 0);
  dependencies.authority.issue = async () => ({
    status: 'issued',
    recoveryRef: 'r'.repeat(43),
    message: { email: 'owner@drako.test', code: '123456', expiresAt: '2027-01-01T00:00:00Z' },
  });
  assert.deepEqual(await app.requestCode({ email: 'owner@drako.test' }), { status: 'unavailable' });
  assert.equal(calls, 1);
});
