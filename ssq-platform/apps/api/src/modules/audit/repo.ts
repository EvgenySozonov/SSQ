import type { Kysely } from 'kysely';
import type { DB } from '../../platform/db-types.js';
import type { Dbx } from '../../platform/db.js';

export type AuditEntry = {
  actorId: string | null;
  action: string;
  entity: string;
  entityId: string;
  before?: unknown;
  after?: unknown;
  ip?: string;
};

export async function recordAudit(db: Dbx, entry: AuditEntry): Promise<void> {
  await db
    .insertInto('audit.audit_log')
    .values({
      actor_user_id: entry.actorId,
      action: entry.action,
      entity: entry.entity,
      entity_id: entry.entityId,
      before: entry.before ?? null,
      after: entry.after ?? null,
      ip: entry.ip ?? null,
    })
    .execute();
}

export async function listAudit(
  db: Kysely<DB>,
  filter: { entity: string; entityId: string; limit: number },
): Promise<Array<{ id: string; action: string; actor_user_id: string | null; created_at: Date }>> {
  return db
    .selectFrom('audit.audit_log')
    .select(['id', 'action', 'actor_user_id', 'created_at'])
    .where('entity', '=', filter.entity)
    .where('entity_id', '=', filter.entityId)
    .orderBy('created_at', 'desc')
    .limit(filter.limit)
    .execute();
}
