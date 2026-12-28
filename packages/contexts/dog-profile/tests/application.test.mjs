import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDogProfileApplication } from '../dist/application/index.js';
import { DogProfileController } from '../dist/presentation/index.js';
import { Dog } from '../dist/domain/aggregates/dog.js';
import { DogName } from '../dist/domain/value-objects/dog-name.js';
import { dogId, ownerId } from '../dist/domain/value-objects/identifiers.js';
import { LocalDate } from '../dist/domain/value-objects/local-date.js';

const owner = ownerId('owner');
const original = Dog.register(
  {
    id: dogId('dog'),
    ownerId: owner,
    name: DogName.create('Max'),
    breed: { kind: 'unknown' },
    sex: 'unknown',
  },
  LocalDate.parse('2026-12-11'),
);
const command = {
  principal: { accountId: 'verified-account' },
  dogId: 'dog',
  name: 'MAX',
  expectedRevision: 7,
};

// Dobles exclusivamente para probar coordinación; no verifican atomicidad de una DB.
function setup(options = {}) {
  const calls = [];
  const app = createDogProfileApplication({
    writes: { isOnline: () => options.online ?? true },
    authorization: {
      resolveAuthenticatedOwner: async () => {
        calls.push('authorize');
        return options.denied ? null : (options.owner ?? owner);
      },
    },
    dogs: {
      findNameById: async (id) => {
        calls.push(['find', id]);
        return (
          options.load ??
          (options.missing
            ? { status: 'not-found' }
            : { status: 'found', stored: { value: original.snapshot, revision: 7 } })
        );
      },
      saveNameWithUniqueName: async (dog, revision) => {
        calls.push(['save', dog.name.value, revision]);
        return options.commit ?? { status: 'saved', revision: 8 };
      },
    },
  });
  return { app, calls };
}

test('RN-DP-28: escritura offline no autentica, lee ni guarda', async () => {
  const { app, calls } = setup({ online: false });
  assert.deepEqual(await app.renameDog(command), { status: 'rejected', reason: 'offline' });
  assert.deepEqual(calls, []);
});
test('RN-DP-29: identidad no autorizada no consulta repositorio', async () => {
  const { app, calls } = setup({ denied: true });
  assert.deepEqual(await app.renameDog(command), { status: 'rejected', reason: 'forbidden' });
  assert.deepEqual(calls, ['authorize']);
});
test('RN-DP-17/29: otro propietario no guarda', async () => {
  const { app, calls } = setup({ owner: ownerId('other') });
  assert.deepEqual(await app.renameDog(command), { status: 'rejected', reason: 'forbidden' });
  assert.equal(
    calls.some((call) => Array.isArray(call) && call[0] === 'save'),
    false,
  );
});
test('RN-DP-02: nombre vacío rechaza sin guardar ni modificar original', async () => {
  const { app, calls } = setup();
  assert.deepEqual(await app.renameDog({ ...command, name: '' }), {
    status: 'rejected',
    reason: 'invalid-name',
  });
  assert.equal(
    calls.some((call) => Array.isArray(call) && call[0] === 'save'),
    false,
  );
  assert.equal(original.snapshot.name.value, 'Max');
});
test('RN-DP-18/35: nombre exacto y revisión se envían al commit atómico', async () => {
  const { app, calls } = setup();
  assert.deepEqual(await app.renameDog({ ...command, name: ' MAX ' }), {
    status: 'renamed',
    dogId: 'dog',
    name: ' MAX ',
    revision: 8,
  });
  assert.deepEqual(calls.at(-1), ['save', ' MAX ', 7]);
  assert.equal(original.snapshot.name.value, 'Max');
});
for (const reason of ['name-taken', 'stale-revision', 'identity-exists']) {
  test(`Conflicto de commit ${reason} no informa éxito`, async () => {
    const { app } = setup({ commit: { status: 'conflict', reason } });
    assert.deepEqual(await app.renameDog(command), { status: 'conflict', reason });
    assert.equal(original.snapshot.name.value, 'Max');
  });
}
test('Perro ausente no se recrea al renombrar', async () => {
  const { app } = setup({ missing: true });
  assert.deepEqual(await app.renameDog(command), { status: 'rejected', reason: 'not-found' });
});
test('Una revisión del cliente obsoleta no llega al commit', async () => {
  const { app, calls } = setup();
  assert.deepEqual(await app.renameDog({ ...command, expectedRevision: 6 }), {
    status: 'conflict',
    reason: 'stale-revision',
  });
  assert.equal(
    calls.some((call) => Array.isArray(call) && call[0] === 'save'),
    false,
  );
});
for (const expectedRevision of [0, -1, 1.5, NaN, Number.MAX_SAFE_INTEGER + 1]) {
  test(`Revisión inválida ${expectedRevision} se rechaza sin leer ni guardar`, async () => {
    const { app, calls } = setup();
    assert.deepEqual(await app.renameDog({ ...command, expectedRevision }), {
      status: 'rejected',
      reason: 'invalid-revision',
    });
    assert.deepEqual(calls, ['authorize']);
  });
}
test('Un fallo de lectura no se presenta como perfil ausente', async () => {
  const { app } = setup({ load: { status: 'unavailable' } });
  assert.deepEqual(await app.renameDog(command), { status: 'unavailable' });
});
for (const status of ['unavailable', 'outcome-unknown']) {
  test(`Un commit ${status} nunca informa renombrado`, async () => {
    const { app } = setup({ commit: { status } });
    assert.deepEqual(await app.renameDog(command), { status });
  });
}
test('Un resultado incierto pide consultar el perfil antes de reintentar', async () => {
  const controller = new DogProfileController({
    renameDog: async () => ({ status: 'outcome-unknown' }),
  });
  const result = await controller.renameDog(command);
  assert.equal(result.status, 'error');
  assert.match(result.message, /Consulta el perfil/);
});
test('Presentador comparte errores útiles sin exponer errores del adaptador', async () => {
  const controller = new DogProfileController({
    renameDog: async () => {
      throw new Error('database secret');
    },
  });
  assert.deepEqual(await controller.renameDog(command), {
    status: 'error',
    message: 'No pudimos guardar. Inténtalo de nuevo.',
  });
});
test('Servicio no disponible informa error sin confirmar un guardado', async () => {
  const controller = new DogProfileController({
    renameDog: async () => ({ status: 'unavailable' }),
  });
  assert.deepEqual(await controller.renameDog(command), {
    status: 'error',
    message: 'No podemos guardar los cambios todavía.',
  });
});
test('Presentador solo muestra guardado tras resultado confirmado', async () => {
  const { app } = setup();
  assert.deepEqual(await new DogProfileController(app).renameDog(command), {
    status: 'saved',
    dogId: 'dog',
    name: 'MAX',
  });
});
