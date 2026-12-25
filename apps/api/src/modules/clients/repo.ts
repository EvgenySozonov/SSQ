import type { Kysely } from 'kysely';
import type { DB } from '../../platform/db-types.js';
import type { Dbx } from '../../platform/db.js';
import { newId } from '../../platform/ids.js';

export type Client = {
  id: string;
  kind: 'person' | 'company';
  display_name: string;
  inn: string | null;
  note: string | null;
  created_at: Date;
};

export type ContactInput = {
  fullName: string;
  phone?: string | null;
  phoneNorm?: string | null;
  email?: string | null;
  role?: string | null;
  isPrimary?: boolean;
};

export async function createClient(
  db: Dbx,
  input: { kind: 'person' | 'company'; displayName: string; inn?: string; note?: string; contacts: ContactInput[] },
): Promise<Client> {
  const id = newId();
  const row = await db
    .insertInto('clients.clients')
    .values({ id, kind: input.kind, display_name: input.displayName, inn: input.inn ?? null, note: input.note ?? null })
    .returningAll()
    .executeTakeFirstOrThrow();
  if (input.contacts.length) {
    await db
      .insertInto('clients.contacts')
      .values(
        input.contacts.map((c, index) => ({
          id: newId(),
          client_id: id,
          full_name: c.fullName,
          phone_raw: c.phone ?? null,
          phone_norm: c.phoneNorm ?? null,
          email: c.email ?? null,
          role: c.role ?? null,
          is_primary: c.isPrimary ?? index === 0,
        })),
      )
      .execute();
  }
  return row as Client;
}

export async function findClientByPhone(db: Kysely<DB>, phoneNorm: string): Promise<Client | null> {
  const row = await db
    .selectFrom('clients.contacts as c')
    .innerJoin('clients.clients as cl', 'cl.id', 'c.client_id')
    .select(['cl.id', 'cl.kind', 'cl.display_name', 'cl.inn', 'cl.note', 'cl.created_at'])
    .where('c.phone_norm', '=', phoneNorm)
    .orderBy('cl.created_at', 'asc')
    .executeTakeFirst();
  return (row as Client | undefined) ?? null;
}

export async function getClient(db: Kysely<DB>, id: string): Promise<Client | null> {
  const row = await db.selectFrom('clients.clients').selectAll().where('id', '=', id).executeTakeFirst();
  return (row as Client | undefined) ?? null;
}

export async function listClients(
  db: Kysely<DB>,
  filter: { q?: string; limit: number; cursor?: string },
): Promise<{ items: Client[]; nextCursor: string | null }> {
  let query = db.selectFrom('clients.clients').selectAll();
  if (filter.q) query = query.where('display_name', 'ilike', `%${filter.q}%`);
  if (filter.cursor) {
    const [iso, id] = Buffer.from(filter.cursor, 'base64url').toString('utf8').split('|');
    if (iso && id) {
      const createdAt = new Date(iso);
      query = query.where((eb) =>
        eb.or([eb('created_at', '<', createdAt), eb.and([eb('created_at', '=', createdAt), eb('id', '<', id)])]),
      );
    }
  }
  const rows = (await query.orderBy('created_at', 'desc').orderBy('id', 'desc').limit(filter.limit + 1).execute()) as Client[];
  const page = rows.slice(0, filter.limit);
  const last = page.at(-1);
  const nextCursor =
    rows.length > filter.limit && last
      ? Buffer.from(`${last.created_at.toISOString()}|${last.id}`).toString('base64url')
      : null;
  return { items: page, nextCursor };
}
