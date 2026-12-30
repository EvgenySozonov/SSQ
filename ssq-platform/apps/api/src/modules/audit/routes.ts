import type { Kysely } from 'kysely';
import { z } from 'zod';
import type { DB } from '../../platform/db-types.js';
import type { App } from '../../platform/http.js';
import { makeAuthenticate, requirePermission } from '../identity/guards.js';
import type { AccessTokens } from '../identity/tokens.js';
import { listAudit } from './repo.js';

export function registerAuditRoutes(app: App, deps: { db: Kysely<DB>; tokens: AccessTokens }): void {
  const { db, tokens } = deps;
  app.get(
    '/v1/audit',
    {
      preHandler: [makeAuthenticate(db, tokens), requirePermission('audit.read')],
      schema: {
        querystring: z.object({
          entity: z.string().min(1),
          entityId: z.string().min(1),
          limit: z.coerce.number().int().min(1).max(200).default(50),
        }),
      },
    },
    async (request) => ({ items: await listAudit(db, request.query) }),
  );
}
