import type { Kysely } from 'kysely';
import type { DB } from '../platform/db-types.js';
import { createDb } from '../platform/db.js';
import { runMigrations } from '../platform/migrate.js';
import { seed } from './seed.js';

export type SeedPolicy =
  | { allowed: true; password: string }
  | { allowed: false; reason: string };

/**
 * Сид создаёт учётки с известным паролем, поэтому в прод без явного --force не идёт.
 * Пароль: SEED_PASSWORD, иначе демонстрационный — только вне production.
 */
export function seedPolicy(env: NodeJS.ProcessEnv, argv: string[]): SeedPolicy {
  const isProduction = env.NODE_ENV === 'production';
  const force = argv.includes('--force');
  if (isProduction && !force) {
    return { allowed: false, reason: 'NODE_ENV=production: сид заблокирован, нужен явный --force' };
  }
  const password = env.SEED_PASSWORD || (isProduction ? '' : 'demo-пароль-1');
  if (!password) {
    return { allowed: false, reason: 'Для production задайте SEED_PASSWORD' };
  }
  if (password.length < 8) {
    return { allowed: false, reason: 'SEED_PASSWORD короче 8 символов' };
  }
  return { allowed: true, password };
}

export function targetDescription(databaseUrl: string): string {
  try {
    const url = new URL(databaseUrl);
    return `${url.hostname}:${url.port || '5432'}${url.pathname}`;
  } catch {
    return 'неразбираемый DATABASE_URL';
  }
}

export async function runSeed(
  env: NodeJS.ProcessEnv,
  argv: string[],
  log: (line: string) => void = console.log,
): Promise<number> {
  const policy = seedPolicy(env, argv);
  if (!policy.allowed) {
    console.error(`seed: отказ — ${policy.reason}`);
    return 1;
  }
  const databaseUrl = env.DATABASE_URL;
  if (!databaseUrl) {
    console.error('seed: отказ — DATABASE_URL не задан');
    return 1;
  }
  log(`seed: база ${targetDescription(databaseUrl)}`);
  const db = createDb(databaseUrl);
  try {
    await runMigrations(db);
    await seed(db, policy.password);
    log('seed: done');
    return 0;
  } finally {
    await db.destroy();
  }
}
