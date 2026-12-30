import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { sql } from 'kysely';
import { createDb } from '../src/platform/db.js';
import { runMigrations } from '../src/platform/migrate.js';
import { startDb, type TestDb } from './helpers/db.js';

const DB_NAME = 'ssq_miglock';

describe('runMigrations под advisory lock', () => {
  let t: TestDb;

  beforeAll(async () => {
    t = await startDb();
    await sql.raw(`drop database if exists ${DB_NAME}`).execute(t.db);
    await sql.raw(`create database ${DB_NAME}`).execute(t.db);
  });

  afterAll(async () => {
    if (t) await t.stop();
  });

  it('два параллельных прогона применяют каждый файл один раз', async () => {
    const url = t.url.replace(/\/[^/?]+$/, `/${DB_NAME}`);
    const a = createDb(url);
    const b = createDb(url);
    try {
      const [ra, rb] = await Promise.all([runMigrations(a), runMigrations(b)]);
      expect(new Set([...ra, ...rb]).size).toBe(ra.length + rb.length);

      const applied = await sql<{ version: string }>`select version from platform.schema_migrations`.execute(a);
      expect(applied.rows.length).toBe(new Set([...ra, ...rb]).size);
    } finally {
      await a.destroy();
      await b.destroy();
    }
  });
});
