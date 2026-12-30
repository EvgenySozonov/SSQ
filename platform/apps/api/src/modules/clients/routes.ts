import type { Kysely } from 'kysely';
import { z } from 'zod';
import type { DB } from '../../platform/db-types.js';
import { notFound } from '../../platform/errors.js';
import type { App } from '../../platform/http.js';
import { makeAuthenticate, requirePermission } from '../identity/guards.js';
import type { AccessTokens } from '../identity/tokens.js';
import { normalizePhone } from '../leads/phone.js';
import { createClient, findClientByPhone, getClient, listClients } from './repo.js';

export function registerClientsRoutes(app: App, deps: { db: Kysely<DB>; tokens: AccessTokens }): void {
  const { db, tokens } = deps;
  const authenticate = makeAuthenticate(db, tokens);
  const canRead = [authenticate, requirePermission('clients.read')];
  const canWrite = [authenticate, requirePermission('clients.write')];

  app.get(
    '/v1/clients',
    {
      preHandler: canRead,
      schema: {
        querystring: z.object({
          q: z.string().optional(),
          cursor: z.string().optional(),
          limit: z.coerce.number().int().min(1).max(100).default(20),
        }),
      },
    },
    async (request) => listClients(db, request.query),
  );

  app.get(
    '/v1/clients/find',
    { preHandler: canRead, schema: { querystring: z.object({ phone: z.string().min(5) }) } },
    async (request) => ({ client: await findClientByPhone(db, normalizePhone(request.query.phone)) }),
  );

  app.get(
    '/v1/clients/:id',
    { preHandler: canRead, schema: { params: z.object({ id: z.string().uuid() }) } },
    async (request) => {
      const client = await getClient(db, request.params.id);
      if (!client) throw notFound('client_not_found', 'Клиент не найден');
      return client;
    },
  );

  app.post(
    '/v1/clients',
    {
      preHandler: canWrite,
      schema: {
        body: z.object({
          kind: z.enum(['person', 'company']),
          displayName: z.string().min(1),
          inn: z.string().optional(),
          note: z.string().optional(),
          contacts: z
            .array(
              z.object({
                fullName: z.string().min(1),
                phone: z.string().optional(),
                email: z.string().email().optional(),
                role: z.string().optional(),
              }),
            )
            .default([]),
        }),
      },
    },
    async (request, reply) => {
      const body = request.body;
      const client = await createClient(db, {
        kind: body.kind,
        displayName: body.displayName,
        inn: body.inn,
        note: body.note,
        contacts: body.contacts.map((c) => ({
          fullName: c.fullName,
          phone: c.phone ?? null,
          phoneNorm: c.phone ? normalizePhone(c.phone) : null,
          email: c.email ?? null,
          role: c.role ?? null,
        })),
      });
      return reply.status(201).send(client);
    },
  );
}
