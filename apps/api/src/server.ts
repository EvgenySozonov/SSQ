import { loadEnvFile } from './platform/env-file.js';
import { loadConfig } from './platform/config.js';
import { createDb } from './platform/db.js';
import { runMigrations } from './platform/migrate.js';
import { buildApp } from './app.js';
import { runNotifyWorker } from './workers/notify.js';

loadEnvFile();
const config = loadConfig(process.env);
const db = createDb(config.databaseUrl);

const applied = await runMigrations(db);
if (applied.length) console.log(`migrations applied: ${applied.join(', ')}`);

const app = await buildApp({ db, config });
await app.listen({ port: config.port, host: '0.0.0.0' });
runNotifyWorker(db, config);

const shutdown = async () => {
  await app.close();
  await db.destroy();
  process.exit(0);
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
