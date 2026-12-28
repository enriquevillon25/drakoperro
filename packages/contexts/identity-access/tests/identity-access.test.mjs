import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  createCurrentSessionApplication,
  createPasswordSignIn,
} from '../dist/application/index.js';

const accountId = 'verified-account';
const request = { email: 'owner@example.invalid', password: '  sent as entered  ' };
const session = { accountId, sessionRef: 'session-reference', emailVerified: true };
const accepted = {
  status: 'accepted',
  account: { accountId, emailVerification: 'verified', method: 'password' },
};

function setupPassword({
  evidence = accepted,
  created = { status: 'created', session },
  continuation = { status: 'created', continuationRef: 'verification-reference' },
} = {}) {
  const calls = [];
  const commands = createPasswordSignIn({
    credentials: {
      async verifyPassword(input) {
        calls.push(['verify', input]);
        return evidence;
      },
    },
    sessions: {
      async createSession(account) {
        calls.push(['create-session', account]);
        return created;
      },
    },
    continuations: {
      async createForAccount(accountId) {
        calls.push(['request-verification', accountId]);
        return continuation;
      },
    },
  });
  return { commands, calls };
}

test('CU-IA-06: solo la cuenta verificada por la autoridad se usa para crear la sesión', async () => {
  const { commands, calls } = setupPassword({
    created: { status: 'created', session: { ...session, privateCredential: 'server-only' } },
  });
  const result = await commands.signInWithPassword({ ...request, accountId: 'client-choice' });
  assert.deepEqual(result, { status: 'authenticated', session });
  assert.deepEqual(calls, [
    ['verify', request],
    ['create-session', { accountId, method: 'password', emailVerified: true }],
  ]);
});

test('RN-IA-20: rechaza método incorrecto sin divulgar datos de la cuenta', async () => {
  for (const evidence of [
    { status: 'rejected' },
    { status: 'original-method-required', method: 'google' },
    { ...accepted, account: { ...accepted.account, method: 'google' } },
  ]) {
    const { commands, calls } = setupPassword({ evidence });
    assert.deepEqual(await commands.signInWithPassword(request), { status: 'rejected' });
    assert.deepEqual(calls, [['verify', request]]);
  }
});

test('RN-IA-02: correo sin verificar o desconocido solo permite continuar la verificación', async () => {
  for (const emailVerification of ['unverified', 'unknown']) {
    const { commands, calls } = setupPassword({
      evidence: { ...accepted, account: { ...accepted.account, emailVerification } },
    });
    assert.deepEqual(await commands.signInWithPassword(request), {
      status: 'requires-email-verification',
      continuation: { purpose: 'email-verification', continuationRef: 'verification-reference' },
    });
    assert.deepEqual(calls, [
      ['verify', request],
      ['request-verification', accountId],
    ]);
  }
});

test('Un fallo de proveedor, autoridad o continuación se conserva como indisponibilidad', async () => {
  for (const [options, expectedCalls] of [
    [{ evidence: { status: 'unavailable' } }, ['verify']],
    [{ created: { status: 'unavailable' } }, ['verify', 'create-session']],
    [
      {
        evidence: {
          ...accepted,
          account: { ...accepted.account, emailVerification: 'unverified' },
        },
        continuation: { status: 'unavailable' },
      },
      ['verify', 'request-verification'],
    ],
  ]) {
    const { commands, calls } = setupPassword(options);
    assert.deepEqual(await commands.signInWithPassword(request), { status: 'unavailable' });
    assert.deepEqual(
      calls.map(([operation]) => operation),
      expectedCalls,
    );
  }
});

test('Un resultado de sesión asignado a otra cuenta no confirma el acceso', async () => {
  const { commands } = setupPassword({
    created: { status: 'created', session: { ...session, accountId: 'another-account' } },
  });
  assert.deepEqual(await commands.signInWithPassword(request), { status: 'unavailable' });
});

test('CU-IA-09: la restauración y el principal consultan la autoridad en cada llamada', async () => {
  const states = [
    { status: 'authenticated', session: { ...session, privateCredential: 'server-only' } },
    { status: 'authenticated', session },
    { status: 'anonymous' },
    { status: 'unavailable' },
  ];
  const current = createCurrentSessionApplication({
    resolveCurrentSession: async () => states.shift(),
    revokeCurrentSession: async () => assert.fail('la lectura no revoca sesiones'),
  });
  assert.deepEqual(await current.restoreSession(), { status: 'authenticated', session });
  assert.deepEqual(await current.resolveCurrentPrincipal(), {
    status: 'authenticated',
    accountId,
    emailVerified: true,
  });
  assert.deepEqual(await current.resolveCurrentPrincipal(), { status: 'anonymous' });
  assert.deepEqual(await current.restoreSession(), { status: 'unavailable' });
});

test('CU-IA-09: una sesión sin confirmación de correo no produce principal', async () => {
  const current = createCurrentSessionApplication({
    resolveCurrentSession: async () => ({
      status: 'authenticated',
      session: { ...session, emailVerified: false },
    }),
  });
  assert.deepEqual(await current.resolveCurrentPrincipal(), { status: 'unavailable' });
});

test('CU-IA-10: la salida refleja el resultado de revocar la sesión corriente', async () => {
  const outcomes = ['unavailable', 'signed-out'];
  const current = createCurrentSessionApplication({
    resolveCurrentSession: async () => assert.fail('la revocación la comprueba la autoridad'),
    revokeCurrentSession: async () => ({ status: outcomes.shift() }),
    revokeAllForAccount: async () =>
      assert.fail('el cierre ordinario no afecta otros dispositivos'),
  });
  assert.deepEqual(await current.signOut(), { status: 'unavailable' });
  assert.deepEqual(await current.signOut(), { status: 'signed-out' });
});
