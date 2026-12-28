import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { SMTPServer } from 'smtp-server';
import {
  SmtpEmailVerificationDelivery,
  SmtpPasswordRecoveryDelivery,
} from '@drako/identity-access/infrastructure';

async function localSmtp(t, security, supportsStartTls = true) {
  const directory = await mkdtemp(join(tmpdir(), 'drako-smtp-test-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const keyPath = join(directory, 'key.pem');
  const certPath = join(directory, 'cert.pem');
  await promisify(execFile)('openssl', [
    'req',
    '-x509',
    '-newkey',
    'rsa:2048',
    '-nodes',
    '-keyout',
    keyPath,
    '-out',
    certPath,
    '-days',
    '1',
    '-subj',
    '/CN=localhost',
    '-addext',
    'subjectAltName=DNS:localhost,IP:127.0.0.1',
  ]);
  const [key, cert] = await Promise.all([readFile(keyPath), readFile(certPath)]);
  const messages = [];
  const server = new SMTPServer({
    secure: security === 'tls',
    key,
    cert,
    authOptional: true,
    disabledCommands: supportsStartTls ? ['AUTH'] : ['AUTH', 'STARTTLS'],
    logger: false,
    onRcptTo(address, _session, callback) {
      if (address.address === 'rejected@example.invalid') {
        const error = new Error('El servidor de prueba rechaza el destinatario.');
        error.responseCode = 550;
        callback(error);
      } else {
        callback();
      }
    },
    onData(stream, session, callback) {
      const chunks = [];
      stream.on('data', (chunk) => chunks.push(chunk));
      stream.once('error', callback);
      stream.once('end', () => {
        messages.push({
          from: session.envelope.mailFrom.address,
          to: session.envelope.rcptTo.map(({ address }) => address),
          content: Buffer.concat(chunks).toString('utf8'),
          encrypted: session.secure,
        });
        callback();
      });
    },
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  t.after(() => new Promise((resolve) => server.close(resolve)));
  return {
    messages,
    configuration: {
      host: '127.0.0.1',
      port: server.server.address().port,
      security,
      from: 'verify@drako.example.invalid',
      tls: { ca: cert.toString(), servername: 'localhost' },
    },
  };
}

for (const security of ['tls', 'starttls']) {
  test(`SMTP ${security} entrega el código al único destinatario esperado`, async (t) => {
    const { configuration, messages } = await localSmtp(t, security);
    const delivery = new SmtpEmailVerificationDelivery(configuration);
    const message = {
      email: 'owner@example.invalid',
      code: '012345',
      expiresAt: new Date(Date.now() + 600_000).toISOString(),
    };
    assert.equal(await delivery.deliver(message), 'accepted');
    assert.equal(messages.length, 1);
    assert.equal(messages[0].encrypted, true);
    assert.equal(messages[0].from, configuration.from);
    assert.deepEqual(messages[0].to, [message.email]);
    assert.match(messages[0].content, /012345/);
    assert.match(messages[0].content, /Drako/);
    assert.equal(
      await delivery.deliver({ ...message, email: 'rejected@example.invalid' }),
      'unavailable',
    );
    assert.equal(
      await delivery.deliver({ ...message, email: 'one@example.invalid,two@example.invalid' }),
      'unavailable',
    );
    assert.equal(messages.length, 1);
  });
}

test('SMTP rechaza un certificado que no está en su almacén de confianza', async (t) => {
  const { configuration, messages } = await localSmtp(t, 'tls');
  const delivery = new SmtpEmailVerificationDelivery({
    ...configuration,
    tls: { servername: 'localhost' },
  });
  assert.equal(
    await delivery.deliver({
      email: 'owner@example.invalid',
      code: '012345',
      expiresAt: new Date(Date.now() + 600_000).toISOString(),
    }),
    'unavailable',
  );
  assert.equal(messages.length, 0);
});

test('SMTP exige STARTTLS cuando el servidor solo ofrece una conexión sin cifrar', async (t) => {
  const { configuration, messages } = await localSmtp(t, 'starttls', false);
  const delivery = new SmtpEmailVerificationDelivery(configuration);
  assert.equal(
    await delivery.deliver({
      email: 'owner@example.invalid',
      code: '012345',
      expiresAt: new Date(Date.now() + 600_000).toISOString(),
    }),
    'unavailable',
  );
  assert.equal(messages.length, 0);
});

test('SMTP de recuperación entrega un mensaje de su propósito con TLS', async (t) => {
  const { configuration, messages } = await localSmtp(t, 'starttls');
  const delivery = new SmtpPasswordRecoveryDelivery(configuration);
  assert.equal(
    await delivery.deliver({
      email: 'owner@example.invalid',
      code: '012345',
      expiresAt: new Date(Date.now() + 600_000).toISOString(),
    }),
    'accepted',
  );
  assert.equal(messages.length, 1);
  assert.equal(messages[0].encrypted, true);
  assert.match(messages[0].content, /para recuperar/);
  assert.match(messages[0].content, /012345/);
  assert.doesNotMatch(messages[0].content, /para confirmar tu correo/);
});
