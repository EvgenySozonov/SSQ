import type { Dbx } from './db.js';

export async function emit(
  db: Dbx,
  event: { aggregate: string; aggregateId: string; event: string; payload: unknown },
): Promise<void> {
  await db
    .insertInto('platform.outbox')
    .values({
      aggregate: event.aggregate,
      aggregate_id: event.aggregateId,
      event: event.event,
      payload: event.payload as never,
    })
    .execute();
}
