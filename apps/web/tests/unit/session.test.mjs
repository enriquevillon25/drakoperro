import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SessionStore } from '../../.test-dist/app/session/session-store.js';
import { safeReturnPath, authFlowPath } from '../../.test-dist/features/auth/model/auth-flow.js';

const session = { accountId: 'account-a', sessionRef: 'session-a', emailVerified: true };
const authenticated = { status: 'authenticated', session };
function api(overrides = {}) {
  return {
    async restore() {
      return { status: 'anonymous' };
    },
    async signIn() {
      return authenticated;
    },
    async signOut() {
      return { status: 'signed-out' };
    },
    ...overrides,
  };
}

test('la restauración distingue servicio no disponible de sesión anónima', async () => {
  const store = new SessionStore(
    api({
      async restore() {
        return { status: 'unavailable' };
      },
    }),
  );
  await store.restore();
  assert.equal(store.getSnapshot().status, 'unavailable');
});
test('una respuesta de login sin cookie confirmada no abre rutas privadas', async () => {
  const store = new SessionStore(api());
  assert.deepEqual(await store.signIn({ email: 'owner@drako.test', password: 'test-only' }), {
    status: 'unavailable',
  });
  assert.equal(store.getSnapshot().status, 'anonymous');
});
test('login confirmado por restauración conserva solo la vista pública de sesión', async () => {
  const store = new SessionStore(
    api({
      async restore() {
        return authenticated;
      },
    }),
  );
  assert.equal(
    (await store.signIn({ email: 'owner@drako.test', password: 'test-only' })).status,
    'authenticated',
  );
  assert.deepEqual(store.getSnapshot(), authenticated);
  assert.ok(!JSON.stringify(store.getSnapshot()).includes('test-only'));
});
test('una restauración atrasada no reabre la sesión después de cerrar', async () => {
  let finish;
  const delayed = new Promise((resolve) => {
    finish = resolve;
  });
  const store = new SessionStore(api({ restore: () => delayed }));
  const restored = store.restore();
  assert.equal(await store.signOut(), true);
  finish(authenticated);
  await restored;
  assert.deepEqual(store.getSnapshot(), { status: 'anonymous' });
});
test('un cierre fallido conserva la sesión y no informa salida confirmada', async () => {
  const store = new SessionStore(
    api({
      async restore() {
        return authenticated;
      },
      async signOut() {
        return { status: 'unavailable' };
      },
    }),
  );
  await store.restore();
  assert.equal(await store.signOut(), false);
  assert.deepEqual(store.getSnapshot(), authenticated);
});
test('las restauraciones simultáneas se deduplican', async () => {
  let calls = 0;
  const store = new SessionStore(
    api({
      async restore() {
        calls += 1;
        return authenticated;
      },
    }),
  );
  await Promise.all([store.restore(), store.restore(), store.restore()]);
  assert.equal(calls, 1);
});
test('el retorno de login solo admite destinos internos conocidos', () => {
  for (const value of [
    'https://evil.invalid',
    '//evil.invalid',
    '/mi-cuenta?next=https://evil.invalid',
    undefined,
    {},
  ])
    assert.equal(safeReturnPath(value), '/mis-perros');
  assert.equal(safeReturnPath('/mi-cuenta'), '/mi-cuenta');
});

test('las transiciones del flujo no redirigen una confirmación al paso anterior', () => {
  assert.equal(
    authFlowPath(
      { kind: 'reset', email: 'test', resetRef: 'ref', expiresAt: 'date' },
      '/recuperar-contrasena',
    ),
    '/nueva-contrasena',
  );
  assert.equal(
    authFlowPath({ kind: 'email-verified' }, '/iniciar-sesion'),
    '/iniciar-sesion?correo-verificado=1',
  );
  assert.equal(
    authFlowPath({ kind: 'password-updated' }, '/recuperar-contrasena'),
    '/nueva-contrasena',
  );
});

test('invalidar durante un login descarta su resultado y permite volver a consultar la sesión', async () => {
  let finish;
  const delayed = new Promise((resolve) => {
    finish = resolve;
  });
  let calls = 0;
  const store = new SessionStore(
    api({
      signIn: () => delayed,
      async restore() {
        calls += 1;
        return { status: 'anonymous' };
      },
    }),
  );
  const pending = store.signIn({ email: 'owner@drako.test', password: 'test-only' });
  store.expire();
  finish(authenticated);
  assert.deepEqual(await pending, { status: 'unavailable' });
  await store.restore();
  assert.equal(calls, 1);
  assert.equal(store.getSnapshot().status, 'anonymous');
});
