import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importViolation, dependencyViolation } from './architecture-rules.mjs';

const contexts = ['dog-profile', 'health-records', 'identity-access', 'owner-profile', 'care-scheduling', 'preventive-care'];
const check = (origin, specifier) => importViolation(origin, specifier, contexts);

test('Dominio no puede importar React, Node ni aplicación', () => {
  const file = 'packages/contexts/dog-profile/src/domain/aggregates/dog.ts';
  for (const dependency of ['react', 'node:fs', '../../application/index.js']) assert.notEqual(check(file, dependency), null);
  assert.equal(check(file, '../value-objects/dog-name.js'), null);
  assert.notEqual(check('packages/contexts/care-scheduling/src/domain/reminder.ts', '@drako/preventive-care/contracts'), null);
});
test('Aplicación depende hacia dentro y no de infraestructura', () => {
  const file = 'packages/contexts/dog-profile/src/application/use-cases/rename.ts';
  assert.equal(check(file, '../../domain/aggregates/dog.js'), null);
  assert.notEqual(check(file, '../../infrastructure/index.js'), null);
  assert.notEqual(check(file, 'react-native'), null);
});
test('Contextos solo se integran por contratos publicados', () => {
  const file = 'packages/contexts/health-records/src/application/create-note.ts';
  assert.equal(check(file, '@drako/dog-profile/contracts'), null);
  assert.equal(check(file, '@drako/identity-access/contracts'), null);
  const calendarConsumer = 'packages/contexts/care-scheduling/src/application/ports/health-records.ts';
  assert.equal(check(calendarConsumer, '@drako/health-records/contracts'), null);
  assert.notEqual(check(calendarConsumer, '@drako/health-records/application'), null);
  assert.notEqual(check(calendarConsumer, '../../../health-records/src/application/ports/health-note-repository.js'), null);
  assert.equal(check(calendarConsumer, '@drako/preventive-care/contracts'), null);
  assert.notEqual(check(calendarConsumer, '@drako/preventive-care/application'), null);
  assert.notEqual(check(calendarConsumer, '../../../preventive-care/src/application/ports/preventive-care-repository.js'), null);
  const preventivePort = 'packages/contexts/preventive-care/src/application/ports/access.ts';
  assert.equal(check(preventivePort, '@drako/identity-access/contracts'), null);
  assert.equal(check(preventivePort, '@drako/dog-profile/contracts'), null);
  assert.notEqual(check(preventivePort, '@drako/health-records/domain'), null);
  const carePort = 'packages/contexts/care-scheduling/src/application/ports/origins.ts';
  assert.equal(check(carePort, '@drako/owner-profile/contracts'), null);
  assert.equal(check(carePort, '@drako/health-records/contracts'), null);
  assert.notEqual(check(carePort, '@drako/preventive-care/infrastructure'), null);
  assert.equal(check('packages/contexts/dog-profile/src/application/ports/access.ts', '@drako/identity-access/contracts'), null);
  const ownerPort = 'packages/contexts/owner-profile/src/application/ports/owner-identity-lookup.ts';
  assert.equal(check(ownerPort, '@drako/identity-access/contracts'), null);
  assert.notEqual(check(ownerPort, '@drako/identity-access/application'), null);
  assert.notEqual(check(ownerPort, '../../../identity-access/src/application/ports/session-authority.js'), null);
  assert.equal(check('packages/contexts/dog-profile/src/application/ports/access.ts', '@drako/owner-profile/contracts'), null);
  assert.notEqual(check('packages/contexts/dog-profile/src/application/ports/access.ts', '@drako/owner-profile/application'), null);
  assert.notEqual(check(file, '@drako/identity-access/application'), null);
  assert.notEqual(check(file, '@drako/dog-profile/application'), null);
  assert.notEqual(check(file, '@drako/dog-profile/domain'), null);
  assert.notEqual(check(file, '../../../dog-profile/src/domain/aggregates/dog.ts'), null);
});
test('Presentación usa contratos/casos de uso sin entrar al dominio', () => {
  const file = 'packages/contexts/dog-profile/src/presentation/controller.ts';
  assert.equal(check(file, '../contracts/index.js'), null);
  assert.notEqual(check(file, '../domain/aggregates/dog.js'), null);
});
test('Un frontend no compone casos de uso de confianza aunque llame composition a su carpeta', () => {
  assert.notEqual(check('packages/shared/frontend/src/composition/services.ts', '@drako/dog-profile/application'), null);
  assert.notEqual(check('apps/web/src/composition/services.ts', '@drako/dog-profile/infrastructure'), null);
  assert.notEqual(check('packages/shared/frontend/src/composition/services.ts', '@drako/health-records/application'), null);
  assert.notEqual(check('apps/mobile/src/composition/services.ts', '@drako/preventive-care/application'), null);
  assert.notEqual(check('apps/web/src/composition/services.ts', '@drako/care-scheduling/application'), null);
  assert.equal(check('apps/server/src/composition/services.ts', '@drako/dog-profile/application'), null);
});
test('UI reusable no conoce casos de uso ni frontend', () => {
  assert.equal(check('packages/shared/ui/src/Screen.tsx', 'react'), null);
  assert.notEqual(check('packages/shared/ui/src/Screen.tsx', '@drako/frontend'), null);
  assert.notEqual(check('packages/shared/ui/src/Screen.tsx', '@drako/dog-profile/contracts'), null);
});
test('El cliente no importa APIs de Node; el archivo de Vite sí puede usarlas', () => {
  assert.notEqual(check('apps/web/src/main.tsx', 'node:fs'), null);
  assert.notEqual(check('packages/shared/frontend/src/screens/Profile.tsx', 'fs'), null);
  assert.equal(check('apps/web/vite.config.ts', 'node:path'), null);
});
test('Un contexto fuera del mapa o sin capa explícita no evade los límites', () => {
  assert.notEqual(check('packages/contexts/unknown/src/domain/model.ts', './value.ts'), null);
  assert.notEqual(check('packages/contexts/dog-profile/src/misc/bypass.ts', 'react'), null);
});
test('Los imports externos y de workspaces deben declararse, aunque estén hoisted', () => {
  const manifest = { dependencies: { '@drako/ui': '0.3.0' }, peerDependencies: { react: '19.3.0' } };
  assert.equal(dependencyViolation('@drako/ui/config', manifest), null);
  assert.equal(dependencyViolation('react', manifest), null);
  assert.equal(dependencyViolation('node:fs', manifest), null);
  assert.notEqual(dependencyViolation('@drako/dog-profile/contracts', manifest), null);
  assert.notEqual(dependencyViolation('axios', manifest), null);
});
