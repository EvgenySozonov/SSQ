import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startDb, type TestDb } from './helpers/db.js';
import { seed } from '../src/seed/seed.js';

describe('сид', () => {
  let t: TestDb;

  beforeAll(async () => {
    t = await startDb();
  });
  afterAll(async () => {
    if (t) await t.stop();
  });

  it('идемпотентен и создаёт по 2–4 объекта', async () => {
    await seed(t.db);
    await seed(t.db);
    const count = async (table: 'identity.users' | 'clients.clients' | 'leads.leads' | 'projects.projects') => {
      const row = await t.db.selectFrom(table).select((eb) => eb.fn.countAll().as('n')).executeTakeFirstOrThrow();
      return Number(row.n);
    };
    expect(await count('identity.users')).toBe(4);
    expect(await count('clients.clients')).toBe(3);
    expect(await count('leads.leads')).toBe(3);
    expect(await count('projects.projects')).toBe(3);
  });
});
