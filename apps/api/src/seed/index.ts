import { loadConfig } from '../platform/config.js';
import { createDb } from '../platform/db.js';
import { runMigrations } from '../platform/migrate.js';
import { seed } from './seed.js';

const config = loadConfig(process.env);
const db = createDb(config.databaseUrl);
await runMigrations(db);
await seed(db);
console.log('seed: done');
await db.destroy();
