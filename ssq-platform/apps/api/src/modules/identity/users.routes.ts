import type { Kysely } from 'kysely';
import { z } from 'zod';
import type { App } from '../../platform/http.js';
import type { DB } from '../../platform/db-types.js';
import { ApiError } from '../../platform/errors.js';
import { recordAudit } from '../audit/repo.js';
import { makeAuthenticate, requirePermission } from './guards.js';
import { createUser, listUsers, setUserPassword, setUserRoles } from './repo.js';
import type { AccessTokens } from './tokens.js';

const rolesSchema = z.array(z.enum(['owner', 'manager', 'foreman', 'accountant', 'client'])).min(1);

export function registerUsersRoutes(app: App, deps: { db: Kysely<DB>; tokens: AccessTokens }): void {
  const { db, tokens } = deps;
  const guard = [makeAuthenticate(db, tokens), requirePermission('users.manage')];

  app.get('/v1/users', { preHandler: guard }, async () => ({ items: await listUsers(db) }));

  app.post(
    '/v1/users',
    {
      preHandler: guard,
      schema: {
        body: z.object({
          email: z.string().email(),
          name: z.string().min(1),
          password: z.string().min(8),
          roles: rolesSchema,
        }),
      },
    },
    async (request, reply) => {
      const user = await createUser(db, request.body);
      await recordAudit(db, {
        actorId: request.auth!.userId,
        action: 'user.created',
        entity: 'user',
        entityId: user.id,
        after: { email: user.email, roles: user.roles },
        ip: request.ip,
      });
      return reply.status(201).send(user);
    },
  );

  app.patch(
    '/v1/users/:id/roles',
    {
      preHandler: guard,
      schema: { params: z.object({ id: z.string().uuid() }), body: z.object({ roles: rolesSchema }) },
    },
    async (request) => {
      await setUserRoles(db, request.params.id, request.body.roles);
      await recordAudit(db, {
        actorId: request.auth!.userId,
        action: 'user.roles_changed',
        entity: 'user',
        entityId: request.params.id,
        after: { roles: request.body.roles },
        ip: request.ip,
      });
      return { ok: true };
    },
  );

  app.post(
    '/v1/users/:id/password',
    {
      preHandler: guard,
      schema: { params: z.object({ id: z.string().uuid() }), body: z.object({ password: z.string().min(8) }) },
    },
    async (request) => {
      const target = await db
        .selectFrom('identity.users')
        .select('id')
        .where('id', '=', request.params.id)
        .executeTakeFirst();
      if (!target) throw new ApiError(404, 'not_found', 'Пользователь не найден');
      await setUserPassword(db, request.params.id, request.body.password);
      await recordAudit(db, {
        actorId: request.auth!.userId,
        action: 'user.password_changed',
        entity: 'user',
        entityId: request.params.id,
        ip: request.ip,
      });
      return { ok: true };
    },
  );
}
