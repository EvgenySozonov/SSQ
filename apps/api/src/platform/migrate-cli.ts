import { loadConfig } from './config.js';
import { createDb } from './db.js';
import { runMigrations } from './migrate.js';

const config = loadConfig(process.env);
const db = createDb(config.databaseUrl);
const ran = await runMigrations(db);
console.log(ran.length ? `applied: ${ran.join(', ')}` : 'nothing to apply');
await db.destroy();
