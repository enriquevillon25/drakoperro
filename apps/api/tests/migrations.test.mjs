import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readdir } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { Pool } from 'pg';

const database = process.env.DRAKO_TEST_DATABASE_URL;
const runner = fileURLToPath(new URL('../scripts/migrate.mjs', import.meta.url));

function migrate(connectionString) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [runner], {
      env: { ...process.env, DRAKO_MIGRATION_DATABASE_URL: connectionString },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let output = '';
    child.stdout.on('data', (data) => {
      output += data;
    });
    child.stderr.on('data', (data) => {
      output += data;
    });
    child.once('error', reject);
    child.once('close', (code) => resolve({ code, output }));
  });
}

test(
  'las migraciones se serializan, revierten errores y detectan historial alterado',
  { skip: !database },
  async (t) => {
    const admin = new Pool({ connectionString: database });
    const name = 'drako_migration_test_' + randomUUID().replaceAll('-', '');
    let pool;
    let created = false;
    try {
      await admin.query(`CREATE DATABASE "${name}"`);
      created = true;
      const url = new URL(database);
      url.pathname = '/' + name;
      pool = new Pool({ connectionString: url.toString() });

      await t.test(
        'un fallo no deja aplicado parte del archivo ni lo registra como completo',
        async () => {
          await pool.query('CREATE SCHEMA dog_profile');
          const result = await migrate(url.toString());
          assert.notEqual(result.code, 0);
          const { rows } = await pool.query(
            "SELECT count(*)::int AS count FROM pg_namespace WHERE nspname = 'owner_profile'",
          );
          assert.equal(rows[0].count, 0);
          const ledger = await pool.query(
            'SELECT count(*)::int AS count FROM public.drako_schema_migrations',
          );
          assert.equal(ledger.rows[0].count, 0);
          await pool.query('DROP SCHEMA dog_profile');
        },
      );

      await t.test('dos ejecutores concurrentes aplican cada archivo una sola vez', async () => {
        const results = await Promise.all([migrate(url.toString()), migrate(url.toString())]);
        for (const result of results) assert.equal(result.code, 0, result.output);
        const { rows } = await pool.query(
          'SELECT count(*)::int AS count FROM public.drako_schema_migrations',
        );
        const files = (await readdir(new URL('../migrations/', import.meta.url))).filter((name) =>
          name.endsWith('.sql'),
        );
        assert.equal(rows[0].count, files.length);
        const repeated = await migrate(url.toString());
        assert.equal(repeated.code, 0, repeated.output);
        assert.doesNotMatch(repeated.output, /Migración aplicada/);
      });

      await t.test(
        'un checksum diferente bloquea continuar con un historial inconsistente',
        async () => {
          await pool.query(
            "UPDATE public.drako_schema_migrations SET sha256 = 'alterado' WHERE name = '001-initial-profiles.sql'",
          );
          const result = await migrate(url.toString());
          assert.notEqual(result.code, 0);
          assert.match(result.output, /Cambió una migración aplicada/);
        },
      );
    } finally {
      await pool?.end();
      if (created) await admin.query(`DROP DATABASE "${name}"`);
      await admin.end();
    }
  },
);
