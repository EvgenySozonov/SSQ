import type { Kysely } from 'kysely';
import { z } from 'zod';
import type { Config } from '../../platform/config.js';
import type { DB, LeadStatus } from '../../platform/db-types.js';
import { forbidden, notFound } from '../../platform/errors.js';
import type { App } from '../../platform/http.js';
import { makeAuthenticate, requirePermission } from '../identity/guards.js';
import type { AccessTokens } from '../identity/tokens.js';
import { getLead, listLeads } from './repo.js';
import { changeStatus, createLead, events } from './use-cases.js';
import { convertLead } from './convert.js';

const statusSchema = z.enum(['new', 'contacted', 'qualified', 'converted', 'rejected']);

export function registerLeadsRoutes(
  app: App,
  deps: { db: Kysely<DB>; tokens: AccessTokens; config: Config },
): void {
  const { db, tokens, config } = deps;
  const authenticate = makeAuthenticate(db, tokens);
  const canRead = [authenticate, requirePermission('leads.read')];
  const canWrite = [authenticate, requirePermission('leads.write')];

  app.post(
    '/v1/leads',
    {
      config: { rateLimit: { max: 10, timeWindow: '1 minute' } },
      schema: {
        body: z.object({
          name: z.string().min(1).max(200),
          phone: z.string().min(5).max(50),
          email: z.string().email().nullish(),
          message: z.string().max(4000).optional(),
          source: z.string().min(1).max(50),
          consent: z.boolean(),
          honeypot: z.string().optional(),
        }),
      },
    },
    async (request, reply) => {
      if (config.siteKey && request.headers['x-site-key'] !== config.siteKey) {
        throw forbidden('site_key_invalid', 'Запрос не от сайта');
      }
      const result = await createLead(db, request.body);
      return reply.status(201).send({ id: result.id });
    },
  );

  app.get(
    '/v1/leads',
    {
      preHandler: canRead,
      schema: {
        querystring: z.object({
          status: statusSchema.optional(),
          cursor: z.string().optional(),
          limit: z.coerce.number().int().min(1).max(100).default(20),
        }),
      },
    },
    async (request) => listLeads(db, request.query as { status?: LeadStatus; cursor?: string; limit: number }),
  );

  app.get(
    '/v1/leads/:id',
    { preHandler: canRead, schema: { params: z.object({ id: z.string().uuid() }) } },
    async (request) => {
      const lead = await getLead(db, request.params.id);
      if (!lead) throw notFound('lead_not_found', 'Заявка не найдена');
      return lead;
    },
  );

  app.post(
    '/v1/leads/:id/status',
    {
      preHandler: canWrite,
      schema: {
        params: z.object({ id: z.string().uuid() }),
        body: z.object({ status: statusSchema, comment: z.string().max(2000).optional() }),
      },
    },
    async (request) =>
      changeStatus(db, {
        leadId: request.params.id,
        to: request.body.status,
        actorId: request.auth!.userId,
        comment: request.body.comment,
        ip: request.ip,
      }),
  );

  app.post(
    '/v1/leads/:id/convert',
    {
      preHandler: canWrite,
      schema: {
        params: z.object({ id: z.string().uuid() }),
        body: z.object({
          choice: z.discriminatedUnion('mode', [
            z.object({ mode: z.literal('existing'), clientId: z.string().uuid() }),
            z.object({
              mode: z.literal('new'),
              client: z.object({
                kind: z.enum(['person', 'company']),
                displayName: z.string().min(1),
                inn: z.string().optional(),
              }),
            }),
          ]),
          project: z.object({ title: z.string().min(1), address: z.string().optional() }),
        }),
      },
    },
    async (request, reply) => {
      const result = await convertLead(db, {
        leadId: request.params.id,
        choice: request.body.choice,
        project: request.body.project,
        actorId: request.auth!.userId,
        ip: request.ip,
      });
      return reply.status(201).send(result);
    },
  );

  app.get(
    '/v1/leads/:id/events',
    { preHandler: canRead, schema: { params: z.object({ id: z.string().uuid() }) } },
    async (request) => ({ items: await events(db, request.params.id) }),
  );
}
