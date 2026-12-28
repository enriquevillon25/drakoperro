import { Logger } from '@nestjs/common';
import { Pool } from 'pg';
import { access, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { createApi } from './composition/create-api.js';
import type { ApiConfiguration } from './composition/api-backend.js';
import { createPostgresWebAuthentication } from './composition/postgres-web-authentication.js';
import {
  createSmtpEmailVerification,
  createSmtpPasswordRecovery,
  smtpVerificationConfigured,
} from './composition/smtp-email-verification.js';

const port = Number(process.env.DRAKO_API_PORT ?? 3001);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('DRAKO_API_PORT debe ser un puerto válido.');
}

const connectionString = process.env.DATABASE_URL;
const pool = connectionString
  ? new Pool({ connectionString, connectionTimeoutMillis: 3_000, statement_timeout: 5_000 })
  : undefined;
pool?.on('error', () => Logger.warn('Se interrumpió una conexión inactiva.', 'PostgreSQL'));

let configuration: ApiConfiguration = pool ? { pool } : {};
const webOrigin = process.env.DRAKO_WEB_ORIGIN;
if (webOrigin !== undefined) {
  if (!pool) throw new Error('DRAKO_WEB_ORIGIN requiere DATABASE_URL.');
  configuration = {
    pool,
    webAuthentication: createPostgresWebAuthentication(pool, {
      origin: webOrigin,
      lifetimeSeconds: Number(process.env.DRAKO_SESSION_TTL_SECONDS),
      continuationLifetimeSeconds: Number(process.env.DRAKO_EMAIL_CONTINUATION_TTL_SECONDS),
      ...(process.env.DRAKO_WEB_ADDITIONAL_ORIGINS === undefined
        ? {}
        : {
            additionalOrigins: process.env.DRAKO_WEB_ADDITIONAL_ORIGINS.split(',').map((origin) =>
              origin.trim(),
            ),
          }),
    }),
  };
}

if (smtpVerificationConfigured(process.env)) {
  if (!pool || !configuration.webAuthentication) {
    throw new Error('La verificación SMTP requiere DATABASE_URL y autenticación web configurada.');
  }
  configuration = {
    ...configuration,
    emailVerification: createSmtpEmailVerification(pool, process.env),
    passwordRecovery: createSmtpPasswordRecovery(pool, process.env),
  };
}

const termsVersion = process.env.DRAKO_TERMS_VERSION;
const privacyVersion = process.env.DRAKO_PRIVACY_VERSION;
if (termsVersion !== undefined || privacyVersion !== undefined) {
  if (!termsVersion || !privacyVersion)
    throw new Error('Configura DRAKO_TERMS_VERSION y DRAKO_PRIVACY_VERSION juntos.');
  configuration = {
    ...configuration,
    registration: {
      policy: { termsVersion, privacyVersion },
      continuationLifetimeSeconds: Number(process.env.DRAKO_EMAIL_CONTINUATION_TTL_SECONDS),
    },
  };
}

const timeZone = process.env.DRAKO_DOG_PROFILE_TIME_ZONE;
if (timeZone !== undefined) {
  const date = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  configuration = {
    ...configuration,
    today: () => {
      const parts = date.formatToParts();
      const year = parts.find(({ type }) => type === 'year')?.value;
      const month = parts.find(({ type }) => type === 'month')?.value;
      const day = parts.find(({ type }) => type === 'day')?.value;
      if (!year || !month || !day)
        throw new Error('No se pudo resolver la fecha civil del perfil.');
      return `${year}-${month}-${day}`;
    },
  };
}

const tlsKeyFile = process.env.DRAKO_TLS_KEY_FILE;
const tlsCertFile = process.env.DRAKO_TLS_CERT_FILE;
if ((tlsKeyFile === undefined) !== (tlsCertFile === undefined)) {
  throw new Error('Configura DRAKO_TLS_KEY_FILE y DRAKO_TLS_CERT_FILE juntos.');
}
const httpsOptions =
  tlsKeyFile && tlsCertFile
    ? { key: await readFile(tlsKeyFile), cert: await readFile(tlsCertFile) }
    : undefined;
const webDirectory = fileURLToPath(new URL('../../web/dist/', import.meta.url));
const web =
  process.env.DRAKO_SERVE_WEB === 'false'
    ? undefined
    : await access(join(webDirectory, 'index.html'))
        .then(() => ({ directory: webDirectory }))
        .catch(() => undefined);
const api = await createApi(configuration, httpsOptions ? { httpsOptions } : {}, web);
api.enableShutdownHooks();
await api.listen(port, '127.0.0.1');
