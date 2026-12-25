import { readdir, readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { sql, type Kysely } from 'kysely';
import type { DB } from './db-types.js';

const migrationsDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'migrations');

export async function runMigrations(db: Kysely<DB>): Promise<string[]> {
  await db.schema
    .createSchema('platform')
    .ifNotExists()
    .execute();
  await db.schema
    .createTable('platform.schema_migrations')
    .ifNotExists()
    .addColumn('version', 'text', (c) => c.primaryKey())
    .addColumn('applied_at', 'timestamptz', (c) => c.defaultTo(db.fn('now')))
    .execute();

  const files = (await readdir(migrationsDir)).filter((f) => f.endsWith('.sql')).sort();
  const appliedRows = await db.selectFrom('platform.schema_migrations').select('version').execute();
  const applied = new Set(appliedRows.map((r) => r.version));

  const ran: string[] = [];
  for (const file of files) {
    if (applied.has(file)) continue;
    const contents = await readFile(join(migrationsDir, file), 'utf8');
    const statements = contents
      .split(/;\s*\n/)
      .map((s) => s.trim())
      .filter(Boolean);
    await db.transaction().execute(async (trx) => {
      for (const statement of statements) {
        await sql.raw(statement).execute(trx);
      }
      await trx.insertInto('platform.schema_migrations').values({ version: file }).execute();
    });
    ran.push(file);
  }
  return ran;
}
