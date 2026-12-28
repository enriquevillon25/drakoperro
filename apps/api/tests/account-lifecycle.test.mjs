import assert from 'node:assert/strict';
import { randomBytes, randomUUID, createHash } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import { test } from 'node:test';
import { Pool } from 'pg';
import { createPasswordRecovery } from '@drako/identity-access/application';
import {
  PostgresPasswordRecovery,
  PostgresPasswordCredentials,
  PostgresSessionStore,
} from '@drako/identity-access/infrastructure';
import { createApi } from '../dist/composition/create-api.js';
import {
  createPostgresEmailVerification,
  createPostgresWebAuthentication,
} from '../dist/composition/postgres-web-authentication.js';

const database = process.env.DRAKO_TEST_DATABASE_URL;
const policy = { termsVersion: 'terms-fixture-v1', privacyVersion: 'privacy-fixture-v1' };
const password = 'contraseña de prueba';
const newPassword = 'contraseña nueva';
const input = (email) => ({
  email,
  password,
  firstName: 'Alba',
  lastName: 'De la Paz',
  consent: { ...policy, termsAccepted: true, privacyAcknowledged: true },
});

test(
  'registro y recuperación por HTTP confirman sus garantías en PostgreSQL',
  { skip: !database },
  async (t) => {
    const admin = new Pool({ connectionString: database });
    const name = 'drako_accounts_' + randomUUID().replaceAll('-', '');
    let pool;
    let api;
    let created = false;
    try {
      await admin.query(`CREATE DATABASE "${name}"`);
      created = true;
      const connection = new URL(database);
      connection.pathname = '/' + name;
      pool = new Pool({ connectionString: connection.toString() });
      const directory = new URL('../migrations/', import.meta.url);
      for (const file of (await readdir(directory)).filter((name) => name.endsWith('.sql')).sort())
        await pool.query(await readFile(new URL(file, directory), 'utf8'));
      const verificationMessages = [];
      const recoveryMessages = [];
      const macKey = randomBytes(32);
      const recoveryAuthority = new PostgresPasswordRecovery(pool, macKey);
      const origin = 'https://drako.example.invalid';
      api = await createApi(
        {
          pool,
          today: () => '2026-12-20',
          webAuthentication: createPostgresWebAuthentication(pool, {
            origin,
            lifetimeSeconds: 600,
            continuationLifetimeSeconds: 900,
          }),
          emailVerification: createPostgresEmailVerification(pool, macKey, {
            async deliver(message) {
              verificationMessages.push(message);
              return 'accepted';
            },
          }),
          passwordRecovery: createPasswordRecovery({
            authority: recoveryAuthority,
            delivery: {
              async deliver(message) {
                recoveryMessages.push(message);
                return 'accepted';
              },
            },
          }),
          registration: { policy, continuationLifetimeSeconds: 900 },
        },
        { logger: false },
      );
      await api.listen(0, '127.0.0.1');
      const url = await api.getUrl();
      const post = (path, body, cookie) =>
        fetch(url + '/api/v1/auth/' + path, {
          method: 'POST',
          headers: { origin, 'content-type': 'application/json', ...(cookie ? { cookie } : {}) },
          body: JSON.stringify(body),
        });
      const register = (email, changes = {}) => post('register', { ...input(email), ...changes });
      const rowFor = async (email) =>
        (
          await pool.query('SELECT * FROM identity_access.password_credentials WHERE email = $1', [
            email,
          ])
        ).rows[0];
      const login = async (email, value = password) => {
        const response = await post('password', { email, password: value });
        const body = await response.json();
        return { response, body, cookie: response.headers.get('set-cookie')?.split(';')[0] };
      };
      const session = async (cookie) =>
        (await fetch(url + '/api/v1/auth/session', { headers: { cookie } })).json();
      const requestRecovery = async (email) => {
        const response = await post('password-recovery/code', { email });
        assert.equal(response.status, 202);
        const data = await response.json();
        assert.deepEqual(Object.keys(data).sort(), ['recoveryRef', 'status']);
        assert.equal(data.status, 'accepted');
        return data.recoveryRef;
      };
      const confirmRecovery = async (recoveryRef, code) => {
        const response = await post('password-recovery/confirm', { recoveryRef, code });
        assert.equal(response.status, 200);
        const data = await response.json();
        assert.equal(data.status, 'reset-authorized');
        assert.equal(response.headers.get('set-cookie'), null);
        return data;
      };
      const verifyRegistration = async (email, registration) => {
        const continuationRef = registration.continuation.continuationRef;
        assert.equal((await post('email-verification/code', { continuationRef })).status, 200);
        const challenge = (
          await pool.query(
            'SELECT challenge_ref FROM identity_access.email_verification_codes WHERE account_id = $1 ORDER BY issued_at DESC LIMIT 1',
            [(await rowFor(email)).account_id],
          )
        ).rows[0];
        const code = verificationMessages.findLast((message) => message.email === email).code;
        const result = await post('email-verification/confirm', {
          continuationRef,
          challengeRef: challenge.challenge_ref,
          code,
        });
        assert.equal(result.status, 200);
      };

      await t.test(
        'registro valida origen, contraseña, nombres y aceptación sin escrituras parciales',
        async () => {
          assert.deepEqual(
            await (await fetch(url + '/api/v1/auth/registration-policy')).json(),
            policy,
          );
          const missingOrigin = await fetch(url + '/api/v1/auth/register', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify(input('blocked@drako.test')),
          });
          assert.equal(missingOrigin.status, 403);
          for (const changes of [
            { password: '1234567' },
            { firstName: ' ' },
            { lastName: '' },
            { consent: { ...input('').consent, termsAccepted: false } },
            { consent: { ...input('').consent, privacyVersion: 'old' } },
          ]) {
            assert.equal((await register('invalid@drako.test', changes)).status, 422);
            assert.equal(await rowFor('invalid@drako.test'), undefined);
          }
          for (const body of [null, {}, { email: 'bad@drako.test' }])
            assert.equal((await post('register', body)).status, 400);
          const malformed = await fetch(url + '/api/v1/auth/register', {
            method: 'POST',
            headers: { origin, 'content-type': 'application/json' },
            body: '{"password":"never-echo-this"',
          });
          assert.equal(malformed.status, 400);
          assert.deepEqual(await malformed.json(), { status: 'invalid-input' });
        },
      );

      let mainRegistration;
      const mainEmail = 'owner@drako.test';
      await t.test(
        'dos registros con el mismo correo crean una sola cuenta y un solo perfil',
        async () => {
          const responses = await Promise.all([
            register(mainEmail),
            register(mainEmail, { firstName: 'Otra' }),
          ]);
          assert.deepEqual(responses.map(({ status }) => status).sort(), [201, 409]);
          const winner = responses.find(({ status }) => status === 201);
          mainRegistration = await winner.json();
          assert.equal(mainRegistration.status, 'requires-email-verification');
          assert.match(mainRegistration.continuation.continuationRef, /^[A-Za-z0-9_-]{43}$/);
          assert.equal(winner.headers.get('set-cookie'), null);
          assert.ok(!JSON.stringify(mainRegistration).includes(password));
          const account = await rowFor(mainEmail);
          assert.equal(account.email_verified_at, null);
          assert.equal(account.credential_revision, '1');
          const profiles = await pool.query(
            'SELECT * FROM owner_profile.profiles WHERE account_id = $1',
            [account.account_id],
          );
          assert.equal(profiles.rowCount, 1);
          assert.notEqual(profiles.rows[0].owner_id, account.account_id);
          assert.equal(profiles.rows[0].country_ref, null);
          const consents = await pool.query(
            'SELECT * FROM identity_access.registration_consents WHERE account_id = $1',
            [account.account_id],
          );
          assert.equal(consents.rowCount, 1);
          assert.equal(consents.rows[0].terms_version, policy.termsVersion);
          assert.equal((await login(mainEmail)).body.status, 'requires-email-verification');
          assert.equal((await fetch(url + '/api/v1/dogs')).status, 401);
        },
      );

      await t.test(
        'un fallo en OP revierte también credenciales, aceptación y continuación',
        async () => {
          await pool.query(
            "ALTER TABLE owner_profile.profiles ADD CONSTRAINT simulate_registration_failure CHECK (first_name <> 'Fallido') NOT VALID",
          );
          try {
            assert.equal(
              (await register('rollback@drako.test', { firstName: 'Fallido' })).status,
              503,
            );
            assert.equal(await rowFor('rollback@drako.test'), undefined);
            const counts = await pool.query(
              'SELECT (SELECT count(*) FROM identity_access.password_credentials)::int AS credentials, (SELECT count(*) FROM identity_access.registration_consents)::int AS consents, (SELECT count(*) FROM owner_profile.profiles)::int AS profiles',
            );
            assert.deepEqual(counts.rows[0], { credentials: 1, consents: 1, profiles: 1 });
          } finally {
            await pool.query(
              'ALTER TABLE owner_profile.profiles DROP CONSTRAINT simulate_registration_failure',
            );
          }
        },
      );

      let firstSession;
      let secondSession;
      let otherSession;
      await t.test(
        'verificar el correo habilita login y acceso al propietario, sin exigir perros o país',
        async () => {
          await verifyRegistration(mainEmail, mainRegistration);
          firstSession = await login(mainEmail);
          secondSession = await login(mainEmail);
          assert.equal(firstSession.body.status, 'authenticated');
          assert.ok(firstSession.cookie);
          const profile = await (
            await fetch(url + '/api/v1/owner-profile', { headers: { cookie: firstSession.cookie } })
          ).json();
          assert.equal(profile.profile.country, null);
          assert.deepEqual(
            await (
              await fetch(url + '/api/v1/dogs', { headers: { cookie: firstSession.cookie } })
            ).json(),
            { status: 'found', active: [], remembered: [] },
          );
          const other = await (await register('other@drako.test')).json();
          await verifyRegistration('other@drako.test', other);
          otherSession = await login('other@drako.test');
        },
      );

      await t.test(
        'solicitudes concurrentes respetan la espera y cuentan intentos por código',
        async () => {
          const refs = await Promise.all(
            Array.from({ length: 5 }, () => requestRecovery(mainEmail)),
          );
          const messages = recoveryMessages.filter((message) => message.email === mainEmail);
          assert.equal(messages.length, 1);
          assert.equal(new Set(refs).size, 5);
          const account = await rowFor(mainEmail);
          const codes = await pool.query(
            'SELECT * FROM identity_access.password_recovery_codes WHERE account_id = $1',
            [account.account_id],
          );
          assert.equal(codes.rowCount, 1);
          assert.ok(!JSON.stringify(codes.rows[0]).includes(messages[0].code));
          const wrong = messages[0].code === '000000' ? '000001' : '000000';
          const attempts = await Promise.all(
            refs.map((recoveryRef) =>
              post('password-recovery/confirm', { recoveryRef, code: wrong }),
            ),
          );
          assert.deepEqual(attempts.map(({ status }) => status).sort(), [422, 422, 422, 422, 429]);
          assert.equal(
            (
              await post('password-recovery/confirm', {
                recoveryRef: refs[0],
                code: messages[0].code,
              })
            ).status,
            429,
          );
          const stored = (
            await pool.query(
              'SELECT incorrect_attempts FROM identity_access.password_recovery_codes WHERE account_id = $1',
              [account.account_id],
            )
          ).rows[0];
          assert.equal(stored.incorrect_attempts, 5);
          assert.equal((await session(firstSession.cookie)).status, 'authenticated');
          // Adelantar solo el reloj de la emisión en la prueba para habilitar el siguiente envío.
          await pool.query(
            "UPDATE identity_access.password_recovery_codes SET issued_at = clock_timestamp() - interval '31 seconds' WHERE account_id = $1",
            [account.account_id],
          );
        },
      );

      await t.test('un código vencido o de otro propósito no autoriza restablecer', async () => {
        const unknown = await requestRecovery('unknown@drako.test');
        assert.equal(
          (await post('password-recovery/confirm', { recoveryRef: unknown, code: '123456' }))
            .status,
          403,
        );
        assert.equal(
          (
            await post('password-recovery/confirm', {
              recoveryRef: mainRegistration.continuation.continuationRef,
              code: '123456',
            })
          ).status,
          403,
        );
        const ref = await requestRecovery(mainEmail);
        const message = recoveryMessages.findLast((message) => message.email === mainEmail);
        const account = await rowFor(mainEmail);
        await pool.query(
          "UPDATE identity_access.password_recovery_codes SET issued_at = clock_timestamp() - interval '601 seconds', expires_at = clock_timestamp() - interval '1 second' WHERE account_id = $1",
          [account.account_id],
        );
        assert.equal(
          (await post('password-recovery/confirm', { recoveryRef: ref, code: message.code }))
            .status,
          410,
        );
      });

      await t.test(
        'restablecer cambia el verificador y revoca todas las sesiones en una transacción',
        async () => {
          const old = await rowFor(mainEmail);
          const staleEvidence = await new PostgresPasswordCredentials(pool).verifyPassword({
            email: mainEmail,
            password,
          });
          assert.equal(staleEvidence.status, 'accepted');
          const ref = await requestRecovery(mainEmail);
          const code = recoveryMessages.findLast((message) => message.email === mainEmail).code;
          const grant = await confirmRecovery(ref, code);
          const secondGrant = await confirmRecovery(ref, code);
          assert.equal((await session(firstSession.cookie)).status, 'authenticated');
          assert.equal(
            (
              await post('password-recovery/reset', {
                resetRef: grant.resetRef,
                newPassword: 'short',
              })
            ).status,
            422,
          );
          await pool.query(
            'ALTER TABLE identity_access.session_accounts ADD CONSTRAINT simulate_revocation_failure CHECK (generation < 1) NOT VALID',
          );
          try {
            assert.equal(
              (await post('password-recovery/reset', { resetRef: grant.resetRef, newPassword }))
                .status,
              503,
            );
            assert.deepEqual(await rowFor(mainEmail), old);
            assert.equal((await session(firstSession.cookie)).status, 'authenticated');
          } finally {
            await pool.query(
              'ALTER TABLE identity_access.session_accounts DROP CONSTRAINT simulate_revocation_failure',
            );
          }
          const results = await Promise.all(
            [grant, secondGrant].map(({ resetRef }) =>
              post('password-recovery/reset', { resetRef, newPassword }),
            ),
          );
          assert.deepEqual(results.map(({ status }) => status).sort(), [200, 403]);
          const updated = await rowFor(mainEmail);
          assert.equal(updated.credential_revision, '2');
          assert.notDeepEqual(updated.password_salt, old.password_salt);
          assert.notDeepEqual(updated.password_digest, old.password_digest);
          assert.deepEqual(updated.email_verified_at, old.email_verified_at);
          for (const saved of [firstSession, secondSession])
            assert.equal((await session(saved.cookie)).status, 'anonymous');
          assert.equal((await session(otherSession.cookie)).status, 'authenticated');
          assert.equal((await login(mainEmail)).response.status, 401);
          assert.equal((await login(mainEmail, newPassword)).body.status, 'authenticated');
          assert.equal(
            (await post('password-recovery/reset', { resetRef: grant.resetRef, newPassword }))
              .status,
            403,
          );
          assert.equal(
            (await post('password-recovery/confirm', { recoveryRef: ref, code })).status,
            403,
          );
          const sessions = new PostgresSessionStore(pool, 600);
          const stale = await sessions
            .forRequest(null, () => assert.fail('contraseña anterior no debe emitir sesión'))
            .createSession({ ...staleEvidence.account, emailVerified: true });
          assert.deepEqual(stale, { status: 'unavailable' });
          const key = createHash('sha256').update(grant.resetRef).digest();
          assert.equal(
            (
              await pool.query(
                'SELECT count(*)::int AS count FROM identity_access.password_reset_grants WHERE credential_digest = $1',
                [key],
              )
            ).rows[0].count,
            1,
          );
        },
      );

      await t.test(
        'recuperar una cuenta pendiente no la convierte en correo verificado',
        async () => {
          const pending = await (await register('pending@drako.test')).json();
          assert.equal(pending.status, 'requires-email-verification');
          const ref = await requestRecovery('pending@drako.test');
          const message = recoveryMessages.findLast(
            (message) => message.email === 'pending@drako.test',
          );
          const grant = await confirmRecovery(ref, message.code);
          assert.equal(
            (await post('password-recovery/reset', { resetRef: grant.resetRef, newPassword }))
              .status,
            200,
          );
          const result = await login('pending@drako.test', newPassword);
          assert.equal(result.body.status, 'requires-email-verification');
          assert.equal(result.cookie, undefined);
        },
      );
    } finally {
      await api?.close();
      if (pool && !pool.ending) await pool.end();
      if (created) await admin.query(`DROP DATABASE "${name}"`);
      await admin.end();
    }
  },
);
