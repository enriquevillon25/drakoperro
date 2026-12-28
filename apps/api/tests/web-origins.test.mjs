import assert from 'node:assert/strict';
import { test } from 'node:test';
import { WebAuthentication } from '../dist/composition/web-authentication.js';

const config = {
  origin: 'https://127.0.0.1:3001',
  lifetimeSeconds: 600,
  credentials: {},
  continuations: {},
};
const request = (origin, method = 'POST') => ({ method, headers: origin ? { origin } : {} });

test('el proxy de desarrollo solo habilita su origen explícito y conserva la restricción por defecto', () => {
  const standard = new WebAuthentication({}, config);
  assert.equal(standard.permitsRequest(request(config.origin)), true);
  assert.equal(standard.permitsRequest(request('https://127.0.0.1:5173')), false);
  const development = new WebAuthentication(
    {},
    { ...config, additionalOrigins: ['https://127.0.0.1:5173'] },
  );
  assert.equal(development.permitsRequest(request('https://127.0.0.1:5173')), true);
  for (const origin of [
    undefined,
    'http://127.0.0.1:5173',
    'https://other.invalid',
    'null',
    config.origin + '.other.invalid',
  ])
    assert.equal(development.permitsRequest(request(origin)), false);
  assert.equal(development.permitsRequest(request(undefined, 'GET')), true);
});

test('la configuración rechaza HTTP, comodines, credenciales y rutas', () => {
  for (const origin of [
    'http://localhost:5173',
    'https://*.example.invalid',
    'https://user:password@localhost',
    'https://localhost/route',
    'https://localhost?query=1',
    '*',
  ])
    assert.throws(() => new WebAuthentication({}, { ...config, additionalOrigins: [origin] }));
});
