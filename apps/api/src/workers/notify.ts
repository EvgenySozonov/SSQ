import type { Kysely } from 'kysely';
import type { Config } from '../platform/config.js';
import type { DB } from '../platform/db-types.js';
import { sendTelegram } from '../modules/leads/notify.js';

const INTERVAL_MS = 2000;
const BATCH = 20;

export function runNotifyWorker(db: Kysely<DB>, config: Config): () => void {
  let stopped = false;
  let timer: NodeJS.Timeout | undefined;

  const tick = async () => {
    if (stopped) return;
    try {
      const rows = await db
        .selectFrom('platform.outbox')
        .selectAll()
        .where('processed_at', 'is', null)
        .where('attempts', '<', 5)
        .orderBy('created_at', 'asc')
        .limit(BATCH)
        .execute();
      for (const row of rows) {
        try {
          if (row.event === 'lead.created' && config.telegram.botToken) {
            await sendTelegram(config, row.payload as Record<string, unknown>);
          }
          await db
            .updateTable('platform.outbox')
            .set({ processed_at: new Date() })
            .where('id', '=', row.id)
            .execute();
        } catch {
          await db
            .updateTable('platform.outbox')
            .set((eb) => ({ attempts: eb('attempts', '+', 1) }))
            .where('id', '=', row.id)
            .execute();
        }
      }
    } catch (error) {
      console.error('notify worker', error);
    }
    timer = setTimeout(tick, INTERVAL_MS);
  };

  timer = setTimeout(tick, INTERVAL_MS);
  return () => {
    stopped = true;
    if (timer) clearTimeout(timer);
  };
}
