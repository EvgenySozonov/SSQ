import { Kysely, PostgresDialect, type Transaction } from 'kysely';
import pg from 'pg';
import type { DB } from './db-types.js';

export function createDb(connectionString: string): Kysely<DB> {
  const pool = new pg.Pool({ connectionString, max: 10 });
  return new Kysely<DB>({ dialect: new PostgresDialect({ pool }) });
}

export type { DB } from './db-types.js';

export type Dbx = Kysely<DB> | Transaction<DB>;
