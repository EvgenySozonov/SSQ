import { GenericContainer, type StartedTestContainer } from 'testcontainers';
import { sql, type Kysely } from 'kysely';
import { createDb } from '../../src/platform/db.js';
import { runMigrations } from '../../src/platform/migrate.js';
import type { Config } from '../../src/platform/config.js';
import type { DB } from '../../src/platform/db-types.js';

export type TestDb = { db: Kysely<DB>; url: string; stop: () => Promise<void> };

/**
 * Порт контейнера открывается раньше, чем Postgres закончил initdb:
 * соединение в это время падает с «the database system is starting up».
 * Ждём готовности запросом, а не временем.
 */
async function waitReady(db: Kysely<DB>, timeoutMs = 60_000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    try {
      await sql`select 1`.execute(db);
      return;
    } catch (error) {
      if (Date.now() > deadline) throw error;
      await new Promise((r) => setTimeout(r, 500));
    }
  }
}

export async function startDb(): Promise<TestDb> {
  const external = process.env.TEST_DATABASE_URL;
  if (external) {
    const db = createDb(external);
    await waitReady(db);
    await db.schema.dropSchema('public').ifExists().cascade().execute().catch(() => {});
    await db.schema.createSchema('public').execute();
    for (const schema of ['identity', 'leads', 'clients', 'projects', 'audit', 'platform']) {
      await db.schema.dropSchema(schema).ifExists().cascade().execute();
    }
    await runMigrations(db);
    return { db, url: external, stop: async () => { await db.destroy(); } };
  }
  const container: StartedTestContainer = await new GenericContainer('postgres:18')
    .withEnvironment({ POSTGRES_USER: 'ssq', POSTGRES_PASSWORD: 'ssq', POSTGRES_DB: 'ssq' })
    .withExposedPorts(5432)
    .withStartupTimeout(120_000)
    .start();
  const url = `postgres://ssq:ssq@${container.getHost()}:${container.getMappedPort(5432)}/ssq`;
  const db = createDb(url);
  await waitReady(db);
  await runMigrations(db);
  return {
    db,
    url,
    stop: async () => {
      await db.destroy();
      await container.stop();
    },
  };
}

export function testConfig(url: string, overrides: Partial<Config> = {}): Config {
  return {
    port: 0,
    databaseUrl: url,
    jwtSecret: 'test-secret-test-secret',
    appOrigin: 'http://localhost:3001',
    siteKey: '',
    telegram: { botToken: '', chatId: '' },
    isProduction: false,
    docsEnabled: true,
    ...overrides,
  };
}
