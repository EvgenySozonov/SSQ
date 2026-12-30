import type { Kysely } from 'kysely';
import { sql } from 'kysely';
import type { Config } from './platform/config.js';
import type { DB } from './platform/db-types.js';
import { buildHttp, type App } from './platform/http.js';
import { AccessTokens } from './modules/identity/tokens.js';
import { registerAuthRoutes } from './modules/identity/routes.js';
import { registerUsersRoutes } from './modules/identity/users.routes.js';
import { registerLeadsRoutes } from './modules/leads/routes.js';
import { registerClientsRoutes } from './modules/clients/routes.js';
import { registerProjectsRoutes } from './modules/projects/routes.js';
import { registerAuditRoutes } from './modules/audit/routes.js';

export type Deps = { db: Kysely<DB>; config: Config };

export async function buildApp(deps: Deps): Promise<App> {
  const app = await buildHttp(deps.config);
  const tokens = new AccessTokens(deps.config.jwtSecret);

  app.get('/healthz', async () => {
    await sql`select 1`.execute(deps.db);
    return { status: 'ok', db: true };
  });

  registerAuthRoutes(app, { db: deps.db, tokens, config: deps.config });
  registerUsersRoutes(app, { db: deps.db, tokens });
  registerLeadsRoutes(app, { db: deps.db, tokens, config: deps.config });
  registerClientsRoutes(app, { db: deps.db, tokens });
  registerProjectsRoutes(app, { db: deps.db, tokens });
  registerAuditRoutes(app, { db: deps.db, tokens });

  return app;
}
