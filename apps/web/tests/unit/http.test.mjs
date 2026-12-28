import assert from 'node:assert/strict';
import { test } from 'node:test';
import { HttpClient, ApiError } from '../../.test-dist/shared/api/http-client.js';
import { createAuthApi } from '../../.test-dist/features/auth/api/auth-api.js';

const json = (value, status = 200) =>
  new Response(JSON.stringify(value), { status, headers: { 'Content-Type': 'application/json' } });
test('el transporte usa mismo origen, evita cachear y no construye URLs con credenciales', async () => {
  let captured;
  const client = new HttpClient(async (path, options) => {
    captured = { path, options };
    return json({ status: 'rejected' }, 401);
  });
  const result = await createAuthApi(client).signIn({
    email: 'owner@drako.test',
    password: 'test-only',
  });
  assert.equal(result.status, 'rejected');
  assert.equal(captured.path, '/api/v1/auth/password');
  assert.equal(captured.options.credentials, 'same-origin');
  assert.equal(captured.options.cache, 'no-store');
  assert.ok(!captured.path.includes('test-only'));
  await assert.rejects(
    client.request('https://other.invalid/api', (x) => x),
    ApiError,
  );
});
test('un DTO inválido no se convierte en sesión por una aserción TypeScript', async () => {
  const api = createAuthApi(
    new HttpClient(async () =>
      json({
        status: 'authenticated',
        session: { accountId: 'a', sessionRef: 's', emailVerified: false },
      }),
    ),
  );
  await assert.rejects(
    api.restore(),
    (error) => error instanceof ApiError && error.reason === 'invalid-response',
  );
});
test('el decodificador elimina campos inesperados de la vista de sesión', async () => {
  const api = createAuthApi(
    new HttpClient(async () =>
      json({
        status: 'authenticated',
        session: {
          accountId: 'a',
          sessionRef: 's',
          emailVerified: true,
          privateCredential: 'never-retain',
        },
      }),
    ),
  );
  assert.deepEqual(await api.restore(), {
    status: 'authenticated',
    session: { accountId: 'a', sessionRef: 's', emailVerified: true },
  });
});
test('un 401 de consulta privada conserva el estado HTTP para invalidar la navegación', async () => {
  const client = new HttpClient(async () => json({ status: 'anonymous' }, 401));
  await assert.rejects(
    client.request('/api/v1/owner-profile', (x) => x),
    (error) => error instanceof ApiError && error.status === 401,
  );
});
test('una página HTML del proxy no se interpreta como respuesta válida de autenticación', async () => {
  const api = createAuthApi(
    new HttpClient(
      async () =>
        new Response('<html>error</html>', {
          status: 200,
          headers: { 'Content-Type': 'text/html' },
        }),
    ),
  );
  await assert.rejects(api.restore(), ApiError);
});

test('abandonar una pantalla cancela la solicitud pendiente sin guardar su respuesta', async () => {
  const controller = new AbortController();
  let transportSignal;
  const client = new HttpClient(
    (_path, options) =>
      new Promise((_resolve, reject) => {
        transportSignal = options.signal;
        options.signal.addEventListener('abort', () => reject(options.signal.reason), {
          once: true,
        });
      }),
  );
  const request = client.request('/api/v1/auth/session', (value) => value, {
    signal: controller.signal,
  });
  controller.abort();
  await assert.rejects(request, (error) => error.name === 'AbortError');
  assert.equal(transportSignal.aborted, true);
});
