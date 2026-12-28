import { randomBytes, randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { Pool, escapeLiteral } from 'pg';
import { provisionDevelopmentAccounts } from '../dist/composition/development-fixtures.js';

// Aprovisionamiento exclusivo de desarrollo local; no implementa registro público.
const root = fileURLToPath(new URL('../../../', import.meta.url));
const local = resolve(root, '.local');
const tls = resolve(local, 'tls');
const token = () => randomBytes(32).toString('base64url');
await mkdir(tls, { recursive: true, mode: 0o700 });

async function createOnce(path, value) {
  try {
    await writeFile(path, value, { flag: 'wx', mode: 0o600 });
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
  }
}

function run(command, args, options = {}) {
  const result = spawnSync(command, args, { cwd: root, stdio: 'inherit', ...options });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`Falló ${command}. Revisa el diagnóstico anterior.`);
}

const settingsPath = resolve(local, 'development.json');
await createOnce(
  settingsPath,
  JSON.stringify(
    {
      adminPassword: token(),
      appPassword: token(),
      hmacKey: token(),
      accounts: [
        {
          email: 'postman@drako.test',
          password: token(),
          accountId: randomUUID(),
          ownerId: randomUUID(),
          verified: true,
        },
        {
          email: 'verificacion@drako.test',
          password: token(),
          accountId: randomUUID(),
          ownerId: randomUUID(),
          verified: false,
        },
      ],
    },
    null,
    2,
  ) + '\n',
);
const settings = JSON.parse(await readFile(settingsPath, 'utf8'));
const databaseUrl = (user, password) => {
  const url = new URL('postgresql://127.0.0.1:5433/drako_dev');
  url.username = user;
  url.password = password;
  return url.toString();
};
const adminUrl = databaseUrl('drako_admin', settings.adminPassword);
const appUrl = databaseUrl('drako_app', settings.appPassword);

if (!existsSync(resolve(tls, 'server.crt'))) {
  const ext = resolve(tls, 'server.ext');
  await createOnce(
    ext,
    'basicConstraints=critical,CA:FALSE\nkeyUsage=critical,digitalSignature,keyEncipherment\nextendedKeyUsage=serverAuth\nsubjectKeyIdentifier=hash\nauthorityKeyIdentifier=keyid,issuer\nsubjectAltName=IP:127.0.0.1,DNS:localhost\n',
  );
  run(
    'openssl',
    [
      'req',
      '-x509',
      '-newkey',
      'rsa:2048',
      '-sha256',
      '-nodes',
      '-days',
      '3650',
      '-subj',
      '/CN=Drako local development CA',
      '-addext',
      'basicConstraints=critical,CA:TRUE',
      '-addext',
      'keyUsage=critical,keyCertSign,cRLSign',
      '-addext',
      'subjectKeyIdentifier=hash',
      '-keyout',
      resolve(tls, 'ca.key'),
      '-out',
      resolve(tls, 'ca.crt'),
    ],
    { stdio: ['ignore', 'ignore', 'pipe'] },
  );
  run(
    'openssl',
    [
      'req',
      '-newkey',
      'rsa:2048',
      '-nodes',
      '-subj',
      '/CN=localhost',
      '-keyout',
      resolve(tls, 'server.key'),
      '-out',
      resolve(tls, 'server.csr'),
    ],
    { stdio: ['ignore', 'ignore', 'pipe'] },
  );
  run(
    'openssl',
    [
      'x509',
      '-req',
      '-sha256',
      '-days',
      '397',
      '-in',
      resolve(tls, 'server.csr'),
      '-CA',
      resolve(tls, 'ca.crt'),
      '-CAkey',
      resolve(tls, 'ca.key'),
      '-CAcreateserial',
      '-extfile',
      ext,
      '-out',
      resolve(tls, 'server.crt'),
    ],
    { stdio: ['ignore', 'ignore', 'pipe'] },
  );
}

await createOnce(
  resolve(local, 'docker.env'),
  `DRAKO_DEV_DATABASE_PASSWORD=${settings.adminPassword}\n`,
);
await createOnce(resolve(local, 'migrations.env'), `DRAKO_MIGRATION_DATABASE_URL=${adminUrl}\n`);
const env =
  [
    '# Generado por dev:setup. Solo desarrollo local; excluido de Git.',
    `DATABASE_URL=${appUrl}`,
    'DRAKO_API_PORT=3001',
    'DRAKO_WEB_ORIGIN=https://127.0.0.1:3001',
    'DRAKO_WEB_ADDITIONAL_ORIGINS=https://127.0.0.1:5173',
    'DRAKO_SESSION_TTL_SECONDS=86400',
    'DRAKO_EMAIL_CONTINUATION_TTL_SECONDS=900',
    'DRAKO_DOG_PROFILE_TIME_ZONE=UTC',
    `DRAKO_TLS_KEY_FILE="${resolve(tls, 'server.key')}"`,
    `DRAKO_TLS_CERT_FILE="${resolve(tls, 'server.crt')}"`,
    'DRAKO_SMTP_HOST=127.0.0.1',
    'DRAKO_SMTP_PORT=1025',
    'DRAKO_SMTP_SECURITY=starttls',
    'DRAKO_SMTP_SERVERNAME=localhost',
    'DRAKO_SMTP_FROM=no-reply@drako.test',
    `DRAKO_SMTP_CA_FILE="${resolve(tls, 'ca.crt')}"`,
    `DRAKO_EMAIL_CODE_HMAC_KEY=${settings.hmacKey}`,
  ].join('\n') + '\n';
await createOnce(resolve(root, 'apps/api/.env.local'), env);

run('docker', [
  'compose',
  '--env-file',
  '.local/docker.env',
  '-f',
  'compose.dev.yaml',
  'up',
  '-d',
  '--wait',
]);
run(process.execPath, ['apps/api/scripts/migrate.mjs'], {
  env: { ...process.env, DRAKO_MIGRATION_DATABASE_URL: adminUrl },
});

const pool = new Pool({ connectionString: adminUrl, connectionTimeoutMillis: 5000 });
try {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const role = await client.query("SELECT 1 FROM pg_roles WHERE rolname = 'drako_app'");
    if (role.rowCount === 0) {
      await client.query(
        `CREATE ROLE drako_app LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE PASSWORD ${escapeLiteral(settings.appPassword)}`,
      );
    }
    await client.query('GRANT CONNECT ON DATABASE drako_dev TO drako_app');
    for (const schema of ['identity_access', 'owner_profile', 'dog_profile']) {
      await client.query(`GRANT USAGE ON SCHEMA ${schema} TO drako_app`);
      await client.query(
        `GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA ${schema} TO drako_app`,
      );
      await client.query(
        `ALTER DEFAULT PRIVILEGES FOR ROLE drako_admin IN SCHEMA ${schema} GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO drako_app`,
      );
    }
    await provisionDevelopmentAccounts(client, settings.accounts);
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
} finally {
  await pool.end();
}

const environment = {
  name: 'Drako local',
  _postman_variable_scope: 'environment',
  values: Object.entries({
    baseUrl: 'https://127.0.0.1:3001',
    webOrigin: 'https://127.0.0.1:3001',
    email: settings.accounts[0].email,
    password: settings.accounts[0].password,
    pendingEmail: settings.accounts[1].email,
    pendingPassword: settings.accounts[1].password,
    ownerRevision: '',
    continuationRef: '',
    challengeRef: '',
    verificationCode: '',
    operationRef: '',
    dogName: 'Drako Postman',
    dogId: '',
    dogRevision: '',
    newDogName: 'Drako actualizado',
    registrationEmail: `registro-${randomUUID()}@drako.test`,
    registrationPassword: token(),
    termsVersion: '',
    privacyVersion: '',
    recoveryEmail: '',
    recoveryCode: '',
    recoveryRef: '',
    resetRef: '',
    recoveryNewPassword: token(),
  }).map(([key, value]) => ({
    key,
    value,
    type: /password/i.test(key) ? 'secret' : 'default',
    enabled: true,
  })),
};
await createOnce(
  resolve(local, 'drako-local.postman_environment.json'),
  JSON.stringify(environment, null, 2) + '\n',
);
console.log('Entorno local listo. Conserva datos, claves y cuentas al repetir dev:setup.');
console.log('API: https://127.0.0.1:3001 — arranca con npm run build:api y npm run start:api.');
console.log(
  'Buzón: https://127.0.0.1:8025. Postman: importa .local/drako-local.postman_environment.json.',
);
