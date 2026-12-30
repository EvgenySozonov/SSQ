import type { Kysely } from 'kysely';
import { z } from 'zod';
import type { DB } from '../../platform/db-types.js';
import { forbidden, notFound } from '../../platform/errors.js';
import type { App } from '../../platform/http.js';
import { hasAllScope, makeAuthenticate, requirePermission, type AuthContext } from '../identity/guards.js';
import type { AccessTokens } from '../identity/tokens.js';
import { addMember, createProject, getProject, isMember, listMembers, listProjectsForUser } from './repo.js';

async function assertRead(db: Kysely<DB>, auth: AuthContext, projectId: string): Promise<void> {
  if (hasAllScope(auth, 'projects.read')) return;
  if (!(await isMember(db, projectId, auth.userId))) throw forbidden('not_a_member', 'Нет доступа к проекту');
}

export function registerProjectsRoutes(app: App, deps: { db: Kysely<DB>; tokens: AccessTokens }): void {
  const { db, tokens } = deps;
  const authenticate = makeAuthenticate(db, tokens);
  const canRead = [authenticate, requirePermission('projects.read')];
  const canWrite = [authenticate, requirePermission('projects.write')];

  app.get('/v1/projects', { preHandler: canRead }, async (request) => {
    const all = hasAllScope(request.auth!, 'projects.read');
    return { items: await listProjectsForUser(db, request.auth!.userId, all) };
  });

  app.get(
    '/v1/projects/:id',
    { preHandler: canRead, schema: { params: z.object({ id: z.string().uuid() }) } },
    async (request) => {
      await assertRead(db, request.auth!, request.params.id);
      const project = await getProject(db, request.params.id);
      if (!project) throw notFound('project_not_found', 'Проект не найден');
      return { ...project, members: await listMembers(db, project.id) };
    },
  );

  app.post(
    '/v1/projects',
    {
      preHandler: canWrite,
      schema: {
        body: z.object({
          clientId: z.string().uuid(),
          title: z.string().min(1),
          address: z.string().optional(),
          status: z.enum(['draft', 'active', 'paused', 'done', 'cancelled']).default('active'),
        }),
      },
    },
    async (request, reply) => {
      const project = await createProject(db, {
        clientId: request.body.clientId,
        title: request.body.title,
        address: request.body.address,
        status: request.body.status,
      });
      await addMember(db, project.id, request.auth!.userId, 'manager');
      return reply.status(201).send(project);
    },
  );

  app.post(
    '/v1/projects/:id/members',
    {
      preHandler: canWrite,
      schema: {
        params: z.object({ id: z.string().uuid() }),
        body: z.object({
          userId: z.string().uuid(),
          role: z.enum(['manager', 'foreman', 'accountant', 'viewer']),
        }),
      },
    },
    async (request) => {
      await addMember(db, request.params.id, request.body.userId, request.body.role);
      return { ok: true };
    },
  );
}
