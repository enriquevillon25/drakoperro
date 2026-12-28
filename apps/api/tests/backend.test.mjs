import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import { Pool } from 'pg';
import { hashPassword, PostgresSessionStore } from '@drako/identity-access/infrastructure';
import { PostgresOwnerRepository } from '@drako/owner-profile/infrastructure';
import { createApi } from '../dist/composition/create-api.js';
import {
  createPostgresEmailVerification,
  createPostgresWebAuthentication,
} from '../dist/composition/postgres-web-authentication.js';

async function startApi(t, options) {
  const app = await createApi(options, { logger: false });
  t.after(() => app.close());
  await app.listen(0, '127.0.0.1');
  return app.getUrl();
}

async function issueSession(sessions, accountId) {
  let credential;
  const result = await sessions
    .forRequest(null, (issued) => {
      credential = issued.value;
    })
    .createSession({ accountId, method: 'password', emailVerified: true });
  assert.equal(result.status, 'created');
  assert.match(credential, /^[A-Za-z0-9_-]{43}$/);
  return { credential, session: result.session };
}

test('Nest arranca y distingue servidor activo de infraestructura sin configurar', async (t) => {
  const url = await startApi(t, {});
  const health = await fetch(url + '/api/health');
  assert.equal(health.status, 200);
  assert.deepEqual(await health.json(), { status: 'ok' });
  for (const path of [
    '/api/database',
    '/api/v1/dogs',
    '/api/v1/auth/session',
    '/api/v1/owner-profile',
  ]) {
    const response = await fetch(url + path);
    assert.equal(response.status, 503);
    assert.deepEqual(await response.json(), { status: 'unavailable' });
  }
  const login = await fetch(url + '/api/v1/auth/password', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: 'owner@example.invalid', password: 'test-only' }),
  });
  assert.equal(login.status, 503);
  assert.equal(login.headers.get('set-cookie'), null);
});

const database = process.env.DRAKO_TEST_DATABASE_URL;

test(
  'Nest y PostgreSQL integran alta y lectura por propietario',
  { skip: !database },
  async (t) => {
    const admin = new Pool({ connectionString: database });
    const name = 'drako_test_' + randomUUID().replaceAll('-', '');
    await admin.query(`CREATE DATABASE "${name}"`).catch(async (error) => {
      await admin.end();
      throw error;
    });
    const connection = new URL(database);
    connection.pathname = '/' + name;
    const pool = new Pool({ connectionString: connection.toString() });
    try {
      const migrations = new URL('../migrations/', import.meta.url);
      for (const filename of (await readdir(migrations))
        .filter((name) => name.endsWith('.sql'))
        .sort()) {
        await pool.query(await readFile(new URL(filename, migrations), 'utf8'));
      }
      await pool.query(
        `INSERT INTO owner_profile.profiles (owner_id, account_id, first_name, last_name, country_ref)
         VALUES ('owner-a', 'account-a', 'Nombre', 'Apellidos', 'kept-country'),
                ('owner-b', 'account-b', 'Nombre', 'Apellidos', NULL),
                ('owner-race', 'account-race', 'Nombre', 'Apellidos', NULL),
                ('owner-duplicate-a', 'account-duplicate', 'Nombre', 'Apellidos', NULL),
                ('owner-duplicate-b', 'account-duplicate', 'Nombre', 'Apellidos', NULL)`,
      );
      await t.test('PostgreSQL confirma una sola edición de la misma revisión', async () => {
        const owners = new PostgresOwnerRepository(pool);
        const loaded = await owners.findByAccountId('account-race');
        assert.equal(loaded.status, 'found');
        const { state, revision } = loaded.stored;
        const changes = ['Amelia', 'Beatriz'].map((firstName) => ({ ...state, firstName }));
        const results = await Promise.all(
          changes.map((change) => owners.saveChanges(change, revision)),
        );
        const winner = results.findIndex(({ status }) => status === 'saved');
        assert.notEqual(winner, -1);
        assert.deepEqual(results[1 - winner], { status: 'conflict', reason: 'stale-revision' });
        assert.deepEqual(await owners.findByAccountId('account-race'), {
          status: 'found',
          stored: { state: changes[winner], revision: results[winner].revision },
        });
        assert.deepEqual(
          await owners.saveChanges(
            { ...state, ownerId: 'owner-duplicate-a', accountId: 'account-duplicate' },
            revision,
          ),
          { status: 'association-conflict' },
        );
      });
      const sessions = new PostgresSessionStore(pool, 600);
      await t.test(
        'PostgreSQL guarda solo el verificador y rechaza una sesión vencida',
        async () => {
          const { credential, session } = await issueSession(sessions, 'account-expiration');
          assert.notEqual(session.sessionRef, credential);
          const {
            rows: [stored],
          } = await pool.query(
            'SELECT credential_digest FROM identity_access.sessions WHERE session_ref = $1',
            [session.sessionRef],
          );
          assert.deepEqual(
            stored.credential_digest,
            createHash('sha256').update(credential).digest(),
          );
          assert.deepEqual(await sessions.forRequest(session.sessionRef).resolveCurrentSession(), {
            status: 'anonymous',
          });
          assert.deepEqual(await sessions.forRequest(credential).resolveCurrentSession(), {
            status: 'authenticated',
            session,
          });
          await pool.query(
            `UPDATE identity_access.sessions SET expires_at = statement_timestamp() - interval '1 second'
           WHERE session_ref = $1`,
            [session.sessionRef],
          );
          assert.deepEqual(await sessions.forRequest(credential).resolveCurrentSession(), {
            status: 'anonymous',
          });
        },
      );
      await t.test(
        'el cierre por dispositivo y el cierre global tienen alcances distintos',
        async () => {
          const first = await issueSession(sessions, 'account-devices');
          const second = await issueSession(sessions, 'account-devices');
          const other = await issueSession(sessions, 'account-elsewhere');
          const firstRequest = sessions.forRequest(first.credential);
          const secondRequest = sessions.forRequest(second.credential);
          assert.deepEqual(await firstRequest.revokeCurrentSession(), { status: 'signed-out' });
          assert.deepEqual(await firstRequest.revokeCurrentSession(), { status: 'signed-out' });
          assert.deepEqual(await firstRequest.resolveCurrentSession(), { status: 'anonymous' });
          assert.deepEqual(await secondRequest.resolveCurrentSession(), {
            status: 'authenticated',
            session: second.session,
          });
          const third = await issueSession(sessions, 'account-devices');
          assert.deepEqual(await sessions.forRequest(null).revokeAllForAccount('account-devices'), {
            status: 'revoked',
          });
          for (const credential of [second.credential, third.credential]) {
            assert.deepEqual(await sessions.forRequest(credential).resolveCurrentSession(), {
              status: 'anonymous',
            });
          }
          const next = await issueSession(sessions, 'account-devices');
          for (const { credential, session } of [next, other]) {
            assert.deepEqual(await sessions.forRequest(credential).resolveCurrentSession(), {
              status: 'authenticated',
              session,
            });
          }
        },
      );
      await t.test(
        'una verificación pendiente o un fallo de entrega no habilitan sesión',
        async () => {
          const blocked = await sessions
            .forRequest(null, () => assert.fail('correo sin verificar'))
            .createSession({
              accountId: 'account-pending',
              method: 'password',
              emailVerified: false,
            });
          assert.deepEqual(blocked, { status: 'unavailable' });
          let prepared;
          const failed = await sessions
            .forRequest(null, ({ value }) => {
              prepared = value;
              throw new Error('falló la preparación de la credencial');
            })
            .createSession({
              accountId: 'account-delivery',
              method: 'password',
              emailVerified: true,
            });
          assert.deepEqual(failed, { status: 'unavailable' });
          assert.ok(prepared);
          assert.deepEqual(await sessions.forRequest(prepared).resolveCurrentSession(), {
            status: 'anonymous',
          });
        },
      );
      await t.test(
        'inicio y cierre por cookie con contraseñas verificadas en PostgreSQL',
        async (http) => {
          const origin = 'https://drako.example.invalid';
          const accounts = [
            { email: 'a@example.invalid', accountId: 'account-a', verified: true },
            { email: 'b@example.invalid', accountId: 'account-b', verified: true },
            { email: 'pending@example.invalid', accountId: 'pending', verified: false },
            { email: 'pending-other@example.invalid', accountId: 'pending-other', verified: false },
          ];
          const verifiers = await Promise.all(accounts.map(() => hashPassword('test-only')));
          assert.notDeepEqual(verifiers[0].salt, verifiers[1].salt);
          assert.notDeepEqual(verifiers[0].digest, verifiers[1].digest);
          for (const [index, { email, accountId, verified }] of accounts.entries()) {
            const { version, salt, digest } = verifiers[index];
            await pool.query(
              `INSERT INTO identity_access.password_credentials
                 (account_id, email, verifier_version, password_salt, password_digest, email_verified_at)
               VALUES ($1, $2, $3, $4, $5, CASE WHEN $6::boolean THEN statement_timestamp() END)`,
              [accountId, email, version, salt, digest, verified],
            );
          }
          let checkedCredentials = 0;
          const authentication = createPostgresWebAuthentication(pool, {
            origin,
            lifetimeSeconds: 600,
            continuationLifetimeSeconds: 120,
          });
          const deliveries = [];
          const emailVerification = createPostgresEmailVerification(pool, randomBytes(32), {
            async deliver(message) {
              if (message.email === 'pending-other@example.invalid')
                throw new Error('transporte no disponible');
              deliveries.push(message);
              return 'accepted';
            },
          });
          const url = await startApi(http, {
            pool,
            today: () => '2026-12-20',
            emailVerification,
            webAuthentication: {
              ...authentication,
              credentials: {
                verifyPassword(input) {
                  checkedCredentials += 1;
                  return authentication.credentials.verifyPassword(input);
                },
              },
            },
          });
          const signIn = (email, password = 'test-only', source = origin) =>
            fetch(url + '/api/v1/auth/password', {
              method: 'POST',
              headers: { origin: source, 'content-type': 'application/json' },
              body: JSON.stringify({ email, password }),
            });
          const crossOriginLogin = await signIn(
            'a@example.invalid',
            'test-only',
            origin + '.other.invalid',
          );
          assert.equal(crossOriginLogin.status, 403);
          assert.equal(crossOriginLogin.headers.get('set-cookie'), null);
          assert.equal(checkedCredentials, 0);
          const malformed = await fetch(url + '/api/v1/auth/password', {
            method: 'POST',
            headers: { origin, 'content-type': 'application/json' },
            body: '{ "password": invalid-credential }',
          });
          assert.equal(malformed.status, 400);
          assert.deepEqual(await malformed.json(), { status: 'invalid-input' });
          assert.equal(checkedCredentials, 0);
          const wrongPassword = await signIn('a@example.invalid', 'incorrect');
          assert.equal(wrongPassword.status, 401);
          assert.equal(wrongPassword.headers.get('set-cookie'), null);
          const absent = await signIn('missing@example.invalid');
          assert.equal(absent.status, 401);
          assert.deepEqual(await absent.json(), await wrongPassword.json());
          const pending = await signIn('pending@example.invalid');
          assert.equal(pending.status, 200);
          assert.equal(pending.headers.get('set-cookie'), null);
          const verification = await pending.json();
          assert.equal(verification.status, 'requires-email-verification');
          assert.equal(verification.continuation.purpose, 'email-verification');
          const continuationDigest = createHash('sha256')
            .update(verification.continuation.continuationRef)
            .digest();
          const { rows } = await pool.query(
            `SELECT account_id FROM identity_access.email_verification_continuations
             WHERE credential_digest = $1 AND expires_at > statement_timestamp()`,
            [continuationDigest],
          );
          assert.deepEqual(rows, [{ account_id: 'pending' }]);
          await http.test(
            'verifica correo con vencimiento, ámbito y conteo concurrente',
            async () => {
              const continuationRef = verification.continuation.continuationRef;
              const otherLogin = await signIn('pending-other@example.invalid');
              const { continuation: other } = await otherLogin.json();
              const verify = (path, input, source = origin) =>
                fetch(url + '/api/v1/auth/email-verification/' + path, {
                  method: 'POST',
                  headers: { origin: source, 'content-type': 'application/json' },
                  body: JSON.stringify(input),
                });
              const requestCode = () => verify('code', { continuationRef });
              const confirm = (challengeRef, code, selected = continuationRef) =>
                verify('confirm', { continuationRef: selected, challengeRef, code });

              assert.equal(
                (await verify('code', { continuationRef }, 'https://wrong.example.invalid')).status,
                403,
              );
              assert.equal(deliveries.length, 0);
              const mailFailure = await verify('code', { continuationRef: other.continuationRef });
              assert.equal(mailFailure.status, 503);
              assert.deepEqual(await mailFailure.json(), { status: 'unavailable' });
              assert.equal(
                (await verify('code', { continuationRef: other.continuationRef })).status,
                429,
              );
              const initialRequests = await Promise.all([requestCode(), requestCode()]);
              assert.deepEqual(initialRequests.map(({ status }) => status).sort(), [200, 429]);
              const issued = await initialRequests.find((request) => request.ok).json();
              assert.deepEqual(Object.keys(issued).sort(), ['challengeRef', 'expiresAt', 'status']);
              assert.equal(deliveries.length, 1);
              assert.equal(deliveries[0].email, 'pending@example.invalid');
              assert.match(deliveries[0].code, /^\d{6}$/);
              const {
                rows: [storedCode],
              } = await pool.query(
                `SELECT code_mac, EXTRACT(EPOCH FROM expires_at - issued_at)::integer AS lifetime
               FROM identity_access.email_verification_codes WHERE challenge_ref = $1`,
                [issued.challengeRef],
              );
              assert.equal(storedCode.lifetime, 600);
              assert.equal(storedCode.code_mac.length, 32);
              assert.equal(
                (await confirm(issued.challengeRef, deliveries[0].code, other.continuationRef))
                  .status,
                403,
              );

              const incorrect = deliveries[0].code === '000000' ? '000001' : '000000';
              const failed = await Promise.all(
                Array.from({ length: 8 }, () => confirm(issued.challengeRef, incorrect)),
              );
              assert.deepEqual(
                failed.map(({ status }) => status).sort(),
                [422, 422, 422, 422, 429, 429, 429, 429],
              );
              assert.equal((await confirm(issued.challengeRef, deliveries[0].code)).status, 429);
              const {
                rows: [counted],
              } = await pool.query(
                'SELECT incorrect_attempts FROM identity_access.email_verification_codes WHERE challenge_ref = $1',
                [issued.challengeRef],
              );
              assert.equal(counted.incorrect_attempts, 5);

              await pool.query(
                `UPDATE identity_access.email_verification_codes
               SET issued_at = clock_timestamp() - interval '601 seconds',
                   expires_at = clock_timestamp() - interval '1 second'
               WHERE challenge_ref = $1`,
                [issued.challengeRef],
              );
              assert.equal((await confirm(issued.challengeRef, deliveries[0].code)).status, 410);

              const second = await requestCode();
              assert.equal(second.status, 200);
              const { challengeRef } = await second.json();
              await pool.query(
                `UPDATE identity_access.email_verification_codes
               SET issued_at = clock_timestamp() - interval '31 seconds' WHERE challenge_ref = $1`,
                [challengeRef],
              );
              assert.equal((await requestCode()).status, 200);
              const confirmed = await confirm(challengeRef, deliveries[1].code);
              assert.equal(confirmed.status, 200);
              assert.deepEqual(await confirmed.json(), { status: 'verified' });
              assert.equal(confirmed.headers.get('set-cookie'), null);
              assert.equal(
                (await (await signIn('pending@example.invalid')).json()).status,
                'authenticated',
              );
            },
          );
          async function authenticate(email) {
            const response = await signIn(email);
            assert.equal(response.status, 200);
            assert.equal(response.headers.get('cache-control'), 'no-store');
            const cookie = response.headers.get('set-cookie');
            assert.match(
              cookie,
              /^__Host-drako-session=[\w-]{43}; Path=\/; Secure; HttpOnly; SameSite=Lax; Expires=/,
            );
            assert.doesNotMatch(cookie, /; Domain=/i);
            const [credential] = cookie.split(';', 1);
            const data = await response.json();
            assert.equal(data.status, 'authenticated');
            assert.deepEqual(Object.keys(data.session).sort(), [
              'accountId',
              'emailVerified',
              'sessionRef',
            ]);
            assert.ok(!JSON.stringify(data).includes(credential.split('=')[1]));
            return { headers: { cookie: credential, origin }, session: data.session };
          }
          const sessionA = await authenticate('a@example.invalid');
          const sessionB = await authenticate('b@example.invalid');
          const dogs = url + '/api/v1/dogs';
          const session = url + '/api/v1/auth/session';
          const ownerProfile = url + '/api/v1/owner-profile';
          const auth = sessionA.headers;
          const asOther = sessionB.headers;
          const input = {
            operationRef: 'operation-1',
            name: 'Luna',
            breed: { kind: 'mixed' },
            sex: 'female',
          };
          const submit = (payload) =>
            fetch(dogs, {
              method: 'POST',
              headers: { ...auth, 'content-type': 'application/json' },
              body: JSON.stringify(payload),
            });

          assert.equal((await fetch(url + '/api/database')).status, 200);
          assert.equal((await fetch(dogs)).status, 401);
          assert.equal(
            (
              await fetch(dogs, {
                method: 'POST',
                headers: { cookie: auth.cookie, 'content-type': 'application/json' },
                body: JSON.stringify(input),
              })
            ).status,
            403,
          );
          const restored = await fetch(session, { headers: auth });
          assert.equal(restored.status, 200);
          assert.equal(restored.headers.get('cache-control'), 'no-store');
          assert.deepEqual(await restored.json(), {
            status: 'authenticated',
            session: sessionA.session,
          });
          assert.equal((await submit({ ...input, breed: null })).status, 400);
          const initial = await fetch(dogs, { headers: auth });
          assert.equal(initial.headers.get('cache-control'), 'no-store');
          assert.deepEqual(await initial.json(), { status: 'found', active: [], remembered: [] });

          const first = await submit({ ...input, ownerId: 'owner-b', birthDate: '2023-05-17' });
          assert.equal(first.status, 201);
          const saved = await first.json();
          assert.equal(saved.status, 'registered');
          assert.deepEqual(
            await (await submit({ ...input, birthDate: '2023-05-17' })).json(),
            saved,
          );
          const changed = await submit({ ...input, name: 'Otro' });
          assert.equal(changed.status, 409);
          assert.deepEqual(await changed.json(), {
            status: 'conflict',
            reason: 'operation-key-reused',
          });

          const sameName = await Promise.all([
            submit({ ...input, operationRef: 'race-a', name: 'Toby' }),
            submit({ ...input, operationRef: 'race-b', name: 'Toby' }),
          ]);
          assert.deepEqual(sameName.map(({ status }) => status).sort(), [201, 409]);
          const conflict = sameName.find(({ status }) => status === 409);
          assert.deepEqual(await conflict.json(), { status: 'conflict', reason: 'name-taken' });
          assert.equal(
            (await submit({ ...input, operationRef: 'case', name: 'luna' })).status,
            201,
          );
          assert.equal(
            (await submit({ ...input, operationRef: 'spaces', name: ' Luna ' })).status,
            201,
          );

          await pool.query(
            'ALTER TABLE dog_profile.registrations ADD CONSTRAINT simulate_failure CHECK (false) NOT VALID',
          );
          const failed = await submit({ ...input, operationRef: 'rollback', name: 'Parcial' });
          assert.equal(failed.status, 503);
          await pool.query(
            'ALTER TABLE dog_profile.registrations DROP CONSTRAINT simulate_failure',
          );

          const listed = await (await fetch(dogs, { headers: auth })).json();
          assert.deepEqual(
            listed.active.map(({ name }) => name),
            ['Luna', 'Toby', 'luna', ' Luna '],
          );
          assert.equal(listed.active[0].dogId, saved.dogId);
          assert.equal(listed.active[0].birthDate, '2023-05-17');
          assert.deepEqual(listed.remembered, []);

          const other = await fetch(dogs, { headers: asOther });
          assert.deepEqual(await other.json(), { status: 'found', active: [], remembered: [] });

          const initialOtherProfile = await (
            await fetch(ownerProfile, { headers: asOther })
          ).json();
          const initialProfile = await fetch(ownerProfile, { headers: auth });
          assert.equal(initialProfile.headers.get('cache-control'), 'no-store');
          const before = (await initialProfile.json()).profile;
          const renamed = await fetch(ownerProfile + '/name', {
            method: 'PATCH',
            headers: { ...auth, 'content-type': 'application/json' },
            body: JSON.stringify({
              ownerId: 'owner-b',
              firstName: 'Alba',
              lastName: 'Paz',
              country: null,
              expectedRevision: before.revision,
            }),
          });
          assert.equal(renamed.status, 200);
          const renamedProfile = (await renamed.json()).profile;
          assert.deepEqual(renamedProfile, {
            ...before,
            firstName: 'Alba',
            lastName: 'Paz',
            revision: '2',
          });
          assert.deepEqual(await (await fetch(ownerProfile, { headers: auth })).json(), {
            status: 'found',
            profile: renamedProfile,
          });
          assert.deepEqual(
            await (await fetch(ownerProfile, { headers: asOther })).json(),
            initialOtherProfile,
          );

          const patchDog = (id, body, headers = auth) =>
            fetch(`${dogs}/${id}/name`, {
              method: 'PATCH',
              headers: { ...headers, 'content-type': 'application/json' },
              body: JSON.stringify(body),
            });
          const readDog = async (id) =>
            (await pool.query('SELECT * FROM dog_profile.dogs WHERE dog_id = $1', [id])).rows[0];

          await http.test(
            'renombrar exige sesión, origen, propietario y revisión válida',
            async () => {
              const before = await readDog(saved.dogId);
              const collectionBefore = (
                await pool.query('SELECT * FROM dog_profile.collections WHERE owner_id = $1', [
                  'owner-a',
                ])
              ).rows[0];
              const change = { name: 'Estrella', expectedRevision: before.revision };
              assert.equal((await patchDog(saved.dogId, change, { origin })).status, 401);
              assert.equal(
                (await patchDog(saved.dogId, change, { cookie: auth.cookie })).status,
                403,
              );
              assert.equal(
                (
                  await patchDog(saved.dogId, change, {
                    ...auth,
                    origin: 'https://other.example.invalid',
                  })
                ).status,
                403,
              );
              assert.equal((await patchDog(saved.dogId, change, asOther)).status, 403);
              assert.equal((await patchDog('missing-dog', change)).status, 404);
              for (const invalid of [
                null,
                {},
                { name: 'X' },
                { name: 123, expectedRevision: 1 },
                { ...change, expectedRevision: '1' },
                { ...change, expectedRevision: 0 },
                { ...change, expectedRevision: 1.5 },
              ]) {
                assert.equal((await patchDog(saved.dogId, invalid)).status, 400);
              }
              assert.equal((await patchDog(saved.dogId, { ...change, name: '' })).status, 422);
              assert.deepEqual(await readDog(saved.dogId), before);
              const result = await patchDog(saved.dogId, {
                ...change,
                ownerId: 'owner-b',
                principal: { accountId: 'account-b' },
                breed: { kind: 'unknown' },
              });
              assert.equal(result.status, 200);
              assert.equal(result.headers.get('cache-control'), 'no-store');
              assert.deepEqual(await result.json(), {
                status: 'renamed',
                dogId: saved.dogId,
                name: 'Estrella',
                revision: before.revision + 1,
              });
              assert.deepEqual(await readDog(saved.dogId), {
                ...before,
                name: 'Estrella',
                revision: before.revision + 1,
              });
              const collectionAfter = (
                await pool.query('SELECT * FROM dog_profile.collections WHERE owner_id = $1', [
                  'owner-a',
                ])
              ).rows[0];
              assert.deepEqual(collectionAfter, collectionBefore);
              const view = await (await fetch(dogs, { headers: auth })).json();
              assert.equal(view.active[0].name, 'Estrella');
              assert.equal(view.active[0].revision, before.revision + 1);
              const stale = await patchDog(saved.dogId, change);
              assert.equal(stale.status, 409);
              assert.deepEqual(await stale.json(), {
                status: 'conflict',
                reason: 'stale-revision',
              });
            },
          );

          await http.test('dos ediciones de la misma revisión no se sobrescriben', async () => {
            const before = await readDog(saved.dogId);
            const results = await Promise.all(
              ['Sol', 'Nube'].map((name) =>
                patchDog(saved.dogId, { name, expectedRevision: before.revision }),
              ),
            );
            assert.deepEqual(results.map(({ status }) => status).sort(), [200, 409]);
            const winner = results.find(({ status }) => status === 200);
            const loser = results.find(({ status }) => status === 409);
            const changed = await winner.json();
            assert.deepEqual(await loser.json(), { status: 'conflict', reason: 'stale-revision' });
            assert.deepEqual(await readDog(saved.dogId), {
              ...before,
              name: changed.name,
              revision: before.revision + 1,
            });
          });

          await http.test(
            'unicidad exacta entre renombres, altas, Recuerdos y propietarios',
            async () => {
              const secondId = listed.active.find(({ name }) => name === 'Toby').dogId;
              const targets = await Promise.all([saved.dogId, secondId].map(readDog));
              const results = await Promise.all(
                targets.map((dog) =>
                  patchDog(dog.dog_id, { name: 'Competido', expectedRevision: dog.revision }),
                ),
              );
              assert.deepEqual(results.map(({ status }) => status).sort(), [200, 409]);
              assert.deepEqual(await results.find(({ status }) => status === 409).json(), {
                status: 'conflict',
                reason: 'name-taken',
              });

              const current = await readDog(saved.dogId);
              const raced = await Promise.all([
                patchDog(saved.dogId, {
                  name: 'Registro y renombre',
                  expectedRevision: current.revision,
                }),
                submit({
                  ...input,
                  operationRef: 'registration-vs-rename',
                  name: 'Registro y renombre',
                }),
              ]);
              assert.equal(
                raced.filter(({ status }) => status === 200 || status === 201).length,
                1,
              );
              assert.deepEqual(await raced.find(({ status }) => status === 409).json(), {
                status: 'conflict',
                reason: 'name-taken',
              });

              await pool.query(`INSERT INTO dog_profile.dogs (dog_id, owner_id, name, breed_kind, sex, birth_date, death_date, profile_photo_id)
              VALUES ('remembered-edit', 'owner-a', 'Nina', 'unknown', 'female', '2018-01-01', '2025-01-01', 'kept-photo')`);
              await pool.query(
                "UPDATE dog_profile.collections SET revision = revision + 1, remembered_dog_ids = array_append(remembered_dog_ids, 'remembered-edit') WHERE owner_id = 'owner-a'",
              );
              const rememberedBefore = await readDog('remembered-edit');
              const changed = await patchDog('remembered-edit', {
                name: 'Nina querida',
                expectedRevision: 1,
              });
              assert.equal(changed.status, 200);
              assert.deepEqual(await readDog('remembered-edit'), {
                ...rememberedBefore,
                name: 'Nina querida',
                revision: 2,
              });
              const latest = await readDog(saved.dogId);
              const reserved = await patchDog(saved.dogId, {
                name: 'Nina querida',
                expectedRevision: latest.revision,
              });
              assert.equal(reserved.status, 409);
              assert.deepEqual(await reserved.json(), { status: 'conflict', reason: 'name-taken' });

              const ownCase = listed.active.find(({ name }) => name === 'luna');
              const exactCase = await patchDog(ownCase.dogId, {
                name: 'LUNA',
                expectedRevision: ownCase.revision,
              });
              assert.equal(exactCase.status, 200);
              const ownSpaces = listed.active.find(({ name }) => name === ' Luna ');
              assert.equal(
                (
                  await patchDog(ownSpaces.dogId, {
                    name: ' LUNA ',
                    expectedRevision: ownSpaces.revision,
                  })
                ).status,
                200,
              );
              assert.equal(
                (await submit({ ...input, operationRef: 'accent-1', name: 'Niná' })).status,
                201,
              );
              assert.equal(
                (await submit({ ...input, operationRef: 'accent-2', name: 'Nina\u0301' })).status,
                201,
              );

              const sameForOtherOwner = await fetch(dogs, {
                method: 'POST',
                headers: { ...asOther, 'content-type': 'application/json' },
                body: JSON.stringify({
                  ...input,
                  operationRef: 'other-owner-same-name',
                  name: 'Nina querida',
                }),
              });
              assert.equal(sameForOtherOwner.status, 201);
              const otherDog = await sameForOtherOwner.json();
              assert.equal(
                (await patchDog(otherDog.dogId, { name: 'Robado', expectedRevision: 1 })).status,
                403,
              );
              await assert.rejects(
                pool.query("UPDATE dog_profile.dogs SET name = 'Nina querida' WHERE dog_id = $1", [
                  saved.dogId,
                ]),
                (error) => error.code === '23505' && error.constraint === 'dogs_owner_name_key',
              );

              const finalView = await (await fetch(dogs, { headers: auth })).json();
              assert.equal(finalView.remembered[0].dogId, 'remembered-edit');
              assert.equal(finalView.remembered[0].revision, 2);
              assert.deepEqual(
                finalView.active.slice(0, 4).map(({ dogId }) => dogId),
                listed.active.map(({ dogId }) => dogId),
              );
            },
          );

          await http.test('un fallo de persistencia no cambia nombre ni revisión', async () => {
            const before = await readDog(saved.dogId);
            await pool.query(
              "ALTER TABLE dog_profile.dogs ADD CONSTRAINT simulate_rename_failure CHECK (name <> 'Nombre fallido') NOT VALID",
            );
            try {
              const response = await patchDog(saved.dogId, {
                name: 'Nombre fallido',
                expectedRevision: before.revision,
              });
              assert.equal(response.status, 503);
              assert.deepEqual(await response.json(), { status: 'unavailable' });
              assert.deepEqual(await readDog(saved.dogId), before);
            } finally {
              await pool.query(
                'ALTER TABLE dog_profile.dogs DROP CONSTRAINT simulate_rename_failure',
              );
            }
          });

          const signOutUrl = url + '/api/v1/auth/sign-out';
          const blockedSignOut = await fetch(signOutUrl, {
            method: 'POST',
            headers: { ...auth, origin: 'https://other.example.invalid' },
          });
          assert.equal(blockedSignOut.status, 403);
          assert.equal(
            (await (await fetch(session, { headers: auth })).json()).status,
            'authenticated',
          );
          const signedOut = await fetch(signOutUrl, { method: 'POST', headers: auth });
          assert.equal(signedOut.status, 200);
          assert.equal(
            signedOut.headers.get('set-cookie'),
            '__Host-drako-session=; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=0',
          );
          assert.deepEqual(await signedOut.json(), {
            status: 'signed-out',
          });
          assert.deepEqual(await (await fetch(session, { headers: auth })).json(), {
            status: 'anonymous',
          });
          assert.equal((await fetch(dogs, { headers: auth })).status, 401);
          assert.equal(
            (await patchDog(saved.dogId, { name: 'Tras cerrar', expectedRevision: 1 })).status,
            401,
          );
          assert.equal((await fetch(ownerProfile, { headers: auth })).status, 401);
          assert.equal((await fetch(dogs, { headers: asOther })).status, 200);
        },
      );
    } finally {
      if (!pool.ending) await pool.end();
      try {
        await admin.query(`DROP DATABASE "${name}"`);
      } finally {
        await admin.end();
      }
    }
  },
);
