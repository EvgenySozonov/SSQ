import type { Kysely } from 'kysely';
import type { DB, LeadStatus } from '../../platform/db-types.js';
import { newId } from '../../platform/ids.js';

export type Lead = {
  id: string;
  source: string;
  name: string;
  phone_raw: string;
  phone_norm: string;
  email: string | null;
  message: string;
  status: LeadStatus;
  owner_user_id: string | null;
  consent_at: Date;
  converted_client_id: string | null;
  converted_project_id: string | null;
  created_at: Date;
  updated_at: Date;
};

export type LeadEvent = {
  id: string;
  lead_id: string;
  kind: string;
  from_status: LeadStatus | null;
  to_status: LeadStatus | null;
  actor_user_id: string | null;
  comment: string | null;
  created_at: Date;
};

export async function insertLead(
  db: Kysely<DB>,
  input: {
    source: string;
    name: string;
    phoneRaw: string;
    phoneNorm: string;
    email: string | null;
    message: string;
    consentAt: Date;
  },
): Promise<Lead> {
  const id = newId();
  const row = await db
    .insertInto('leads.leads')
    .values({
      id,
      source: input.source,
      name: input.name,
      phone_raw: input.phoneRaw,
      phone_norm: input.phoneNorm,
      email: input.email,
      message: input.message,
      status: 'new',
      owner_user_id: null,
      consent_at: input.consentAt,
      converted_client_id: null,
      converted_project_id: null,
    })
    .returningAll()
    .executeTakeFirstOrThrow();
  return row as Lead;
}

export async function getLead(db: Kysely<DB>, id: string): Promise<Lead | null> {
  const row = await db.selectFrom('leads.leads').selectAll().where('id', '=', id).executeTakeFirst();
  return (row as Lead | undefined) ?? null;
}

export async function listLeads(
  db: Kysely<DB>,
  filter: { status?: LeadStatus; cursor?: string; limit: number },
): Promise<{ items: Lead[]; nextCursor: string | null }> {
  let query = db.selectFrom('leads.leads').selectAll();
  if (filter.status) query = query.where('status', '=', filter.status);
  if (filter.cursor) {
    const [createdAt, id] = decodeCursor(filter.cursor);
    query = query.where((eb) =>
      eb.or([eb('created_at', '<', createdAt), eb.and([eb('created_at', '=', createdAt), eb('id', '<', id)])]),
    );
  }
  const rows = await query.orderBy('created_at', 'desc').orderBy('id', 'desc').limit(filter.limit + 1).execute();
  const page = rows.slice(0, filter.limit) as Lead[];
  const last = page.at(-1);
  const nextCursor = rows.length > filter.limit && last ? encodeCursor(last.created_at, last.id) : null;
  return { items: page, nextCursor };
}

export function encodeCursor(createdAt: Date, id: string): string {
  return Buffer.from(`${createdAt.toISOString()}|${id}`).toString('base64url');
}

export function decodeCursor(cursor: string): [Date, string] {
  const [iso, id] = Buffer.from(cursor, 'base64url').toString('utf8').split('|');
  if (!iso || !id) throw new Error('bad cursor');
  return [new Date(iso), id];
}

export async function updateLeadStatus(db: Kysely<DB>, id: string, status: LeadStatus): Promise<Lead> {
  const row = await db
    .updateTable('leads.leads')
    .set({ status, updated_at: new Date() })
    .where('id', '=', id)
    .returningAll()
    .executeTakeFirstOrThrow();
  return row as Lead;
}

export async function markConverted(
  db: Kysely<DB>,
  id: string,
  clientId: string,
  projectId: string,
): Promise<Lead> {
  const row = await db
    .updateTable('leads.leads')
    .set({ status: 'converted', converted_client_id: clientId, converted_project_id: projectId, updated_at: new Date() })
    .where('id', '=', id)
    .returningAll()
    .executeTakeFirstOrThrow();
  return row as Lead;
}

export async function addLeadEvent(
  db: Kysely<DB>,
  event: {
    leadId: string;
    kind: string;
    fromStatus: LeadStatus | null;
    toStatus: LeadStatus | null;
    actorUserId: string | null;
    comment: string | null;
  },
): Promise<void> {
  await db
    .insertInto('leads.lead_events')
    .values({
      lead_id: event.leadId,
      kind: event.kind,
      from_status: event.fromStatus,
      to_status: event.toStatus,
      actor_user_id: event.actorUserId,
      comment: event.comment,
    })
    .execute();
}

export async function listLeadEvents(db: Kysely<DB>, leadId: string): Promise<LeadEvent[]> {
  const rows = await db
    .selectFrom('leads.lead_events')
    .selectAll()
    .where('lead_id', '=', leadId)
    .orderBy('created_at', 'asc')
    .execute();
  return rows as LeadEvent[];
}
