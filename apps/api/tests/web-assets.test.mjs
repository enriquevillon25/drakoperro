import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApi } from '../dist/composition/create-api.js';

test('el host entrega la SPA sin convertir las rutas API o archivos privados en HTML', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'drako-web-assets-'));
  let app;
  try {
    await writeFile(
      join(directory, 'index.html'),
      '<!doctype html><html><body>test web</body></html>',
    );
    await writeFile(join(directory, '.env'), 'must-not-be-public');
    await writeFile(join(directory, 'asset.js'), 'console.info("test");');
    app = await createApi({}, { logger: false }, { directory });
    await app.listen(0, '127.0.0.1');
    const base = await app.getUrl();
    const navigation = await fetch(base + '/iniciar-sesion', { headers: { accept: 'text/html' } });
    assert.equal(navigation.status, 200);
    assert.match(navigation.headers.get('content-type'), /text\/html/);
    assert.match(await navigation.text(), /test web/);
    const api = await fetch(base + '/api/health', { headers: { accept: 'text/html' } });
    assert.deepEqual(await api.json(), { status: 'ok' });
    const unknown = await fetch(base + '/api/missing', { headers: { accept: 'text/html' } });
    assert.equal(unknown.status, 404);
    assert.doesNotMatch(await unknown.text(), /test web/);
    const hidden = await fetch(base + '/.env', { headers: { accept: 'text/html' } });
    assert.ok(hidden.status >= 400);
    assert.ok(!(await hidden.text()).includes('must-not-be-public'));
    const asset = await fetch(base + '/asset.js');
    assert.equal(asset.status, 200);
  } finally {
    await app?.close();
    await rm(directory, { recursive: true, force: true });
  }
});
