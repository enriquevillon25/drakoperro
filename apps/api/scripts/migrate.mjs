import { createHash } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import { Pool } from 'pg';

const connectionString = process.env.DRAKO_MIGRATION_DATABASE_URL ?? process.env.DATABASE_URL;
if (!connectionString) throw new Error('Falta DRAKO_MIGRATION_DATABASE_URL o DATABASE_URL.');
const pool = new Pool({ connectionString, connectionTimeoutMillis: 5_000 });
const client = await pool.connect();
try {
  await client.query('SELECT pg_advisory_lock(73140, 1)');
  await client.query(
    `CREATE TABLE IF NOT EXISTS public.drako_schema_migrations (
       name text PRIMARY KEY,
       sha256 text NOT NULL,
       applied_at timestamptz NOT NULL DEFAULT clock_timestamp()
     )`,
  );
  const directory = new URL('../migrations/', import.meta.url);
  const names = (await readdir(directory)).filter((name) => name.endsWith('.sql')).sort();
  for (const name of names) {
    const sql = await readFile(new URL(name, directory), 'utf8');
    const checksum = createHash('sha256').update(sql).digest('hex');
    const { rows } = await client.query(
      'SELECT sha256 FROM public.drako_schema_migrations WHERE name = $1',
      [name],
    );
    if (rows[0]) {
      if (rows[0].sha256 !== checksum) throw new Error(`Cambió una migración aplicada: ${name}`);
      continue;
    }
    if (!/^\s*BEGIN\s*;/i.test(sql) || !/COMMIT\s*;\s*$/i.test(sql)) {
      throw new Error(`La migración requiere BEGIN y COMMIT: ${name}`);
    }
    const body = sql.replace(/^\s*BEGIN\s*;\s*/i, '').replace(/\s*COMMIT\s*;\s*$/i, '');
    try {
      await client.query('BEGIN');
      await client.query(body);
      await client.query(
        'INSERT INTO public.drako_schema_migrations (name, sha256) VALUES ($1, $2)',
        [name, checksum],
      );
      await client.query('COMMIT');
      console.log(`Migración aplicada: ${name}`);
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    }
  }
  console.log('Migraciones al día.');
} finally {
  await client.query('SELECT pg_advisory_unlock(73140, 1)').catch(() => undefined);
  client.release();
  await pool.end();
}
