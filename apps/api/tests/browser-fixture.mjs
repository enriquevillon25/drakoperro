import { createServer } from 'node:net';
import { randomBytes, randomUUID, createHash, X509Certificate } from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify, parseEnv } from 'node:util';
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Pool } from 'pg';
import { createPasswordRecovery } from '@drako/identity-access/application';
import {
  PostgresPasswordRecovery,
  PostgresSessionStore,
} from '@drako/identity-access/infrastructure';
import { createApi } from '../dist/composition/create-api.js';
import {
  createPostgresWebAuthentication,
  createPostgresEmailVerification,
} from '../dist/composition/postgres-web-authentication.js';
import { provisionDevelopmentAccounts } from '../dist/composition/development-fixtures.js';

const root = fileURLToPath(new URL('../../../', import.meta.url));
export async function createBrowserTls() {
  const directory = await mkdtemp(join(tmpdir(), 'drako-browser-tls-'));
  const keyFile = join(directory, 'key.pem');
  const certFile = join(directory, 'cert.pem');
  await promisify(execFile)('openssl', [
    'req',
    '-x509',
    '-newkey',
    'rsa:2048',
    '-nodes',
    '-keyout',
    keyFile,
    '-out',
    certFile,
    '-days',
    '1',
    '-subj',
    '/CN=localhost',
    '-addext',
    'subjectAltName=IP:127.0.0.1,DNS:localhost',
  ]);
  const key = await readFile(keyFile);
  const cert = await readFile(certFile);
  const spki = createHash('sha256')
    .update(new X509Certificate(cert).publicKey.export({ type: 'spki', format: 'der' }))
    .digest('base64');
  return { key, cert, spki, close: () => rm(directory, { recursive: true, force: true }) };
}

export async function createBrowserBackend(tls) {
  const connection =
    process.env.DRAKO_TEST_DATABASE_URL ??
    parseEnv(await readFile(join(root, '.local/migrations.env'), 'utf8'))
      .DRAKO_MIGRATION_DATABASE_URL;
  if (!connection) throw new Error('Configura DRAKO_TEST_DATABASE_URL o prepara el entorno local.');
  const admin = new Pool({ connectionString: connection });
  const name = 'drako_browser_' + randomUUID().replaceAll('-', '');
  let pool;
  let app;
  let created = false;
  const close = async () => {
    await app?.close();
    if (pool && !pool.ending) await pool.end();
    if (created) await admin.query(`DROP DATABASE "${name}"`);
    await admin.end();
  };
  try {
    await admin.query(`CREATE DATABASE "${name}"`);
    created = true;
    const url = new URL(connection);
    url.pathname = '/' + name;
    pool = new Pool({ connectionString: url.toString(), connectionTimeoutMillis: 3000 });
    const migrations = new URL('../migrations/', import.meta.url);
    for (const file of (await readdir(migrations)).filter((name) => name.endsWith('.sql')).sort())
      await pool.query(await readFile(new URL(file, migrations), 'utf8'));
    const accounts = [
      {
        email: 'web-verified@drako.test',
        password: 'Drako prueba web 123',
        verified: true,
        accountId: randomUUID(),
        ownerId: randomUUID(),
      },
      {
        email: 'web-pending@drako.test',
        password: 'Drako prueba web 123',
        verified: false,
        accountId: randomUUID(),
        ownerId: randomUUID(),
      },
    ];
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await provisionDevelopmentAccounts(client, accounts);
      await client.query(
        "UPDATE owner_profile.profiles SET first_name = 'Alba', last_name = 'De la Paz'",
      );
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
    const socket = createServer();
    await new Promise((resolve, reject) =>
      socket.listen(0, '127.0.0.1', resolve).once('error', reject),
    );
    const port = socket.address().port;
    await new Promise((resolve) => socket.close(resolve));
    const origin = `https://127.0.0.1:${port}`;
    const verification = [];
    const recovery = [];
    const key = randomBytes(32);
    app = await createApi(
      {
        pool,
        today: () => '2026-12-20',
        webAuthentication: createPostgresWebAuthentication(pool, {
          origin,
          lifetimeSeconds: 600,
          continuationLifetimeSeconds: 900,
        }),
        emailVerification: createPostgresEmailVerification(pool, key, {
          async deliver(message) {
            verification.push(message);
            return 'accepted';
          },
        }),
        passwordRecovery: createPasswordRecovery({
          authority: new PostgresPasswordRecovery(pool, key),
          delivery: {
            async deliver(message) {
              recovery.push(message);
              return 'accepted';
            },
          },
        }),
        registration: {
          policy: {
            termsVersion: 'browser-fixture-terms-v1',
            privacyVersion: 'browser-fixture-privacy-v1',
          },
          continuationLifetimeSeconds: 900,
        },
      },
      {
        logger: false,
        forceCloseConnections: true,
        httpsOptions: { key: tls.key, cert: tls.cert },
      },
      { directory: join(root, 'apps/web/dist') },
    );
    await app.listen(port, '127.0.0.1');
    return {
      url: origin,
      accounts,
      verification,
      recovery,
      close,
      revoke: async () => {
        const result = await new PostgresSessionStore(pool, 600)
          .forRequest(null)
          .revokeAllForAccount(accounts[0].accountId);
        if (result.status !== 'revoked') throw new Error('No se pudo revocar la sesión de prueba.');
      },
    };
  } catch (error) {
    await close();
    throw error;
  }
}
