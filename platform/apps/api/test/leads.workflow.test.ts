import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { sql } from 'kysely';
import { buildApp } from '../src/app.js';
import { startDb, testConfig, type TestDb } from './helpers/db.js';
import { makeUser, auth } from './helpers/auth.js';
import { insertLead } from '../src/modules/leads/repo.js';

describe('жизненный цикл заявки', () => {
  let t: TestDb;
  let app: Awaited<ReturnType<typeof buildApp>>;
  let token: string;

  beforeAll(async () => {
    t = await startDb();
    app = await buildApp({ db: t.db, config: testConfig(t.url) });
    token = (await makeUser(t.db, app, { email: 'manager@ssq.test', roles: ['manager'] })).accessToken;
  });
  afterAll(async () => {
    if (app) await app.close();
    if (t) await t.stop();
  });

  async function newLead(name = 'Тест'): Promise<string> {
    const res = await app.inject({
      method: 'POST',
      url: '/v1/leads',
      payload: { name, phone: '89161112233', source: 'contacts-page', consent: true },
    });
    return res.json().id as string;
  }

  it('переход new → contacted пишет событие и аудит', async () => {
    const id = await newLead();
    const res = await app.inject({
      method: 'POST',
      url: `/v1/leads/${id}/status`,
      headers: auth(token),
      payload: { status: 'contacted', comment: 'Позвонили' },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().status).toBe('contacted');
    const events = await app.inject({ method: 'GET', url: `/v1/leads/${id}/events`, headers: auth(token) });
    expect(events.json().items).toHaveLength(2);
    const audit = await t.db
      .selectFrom('audit.audit_log')
      .selectAll()
      .where('entity_id', '=', id)
      .where('action', '=', 'lead.status_changed')
      .execute();
    expect(audit).toHaveLength(1);
  });

  it('переход в converted напрямую запрещён', async () => {
    const id = await newLead();
    const res = await app.inject({
      method: 'POST',
      url: `/v1/leads/${id}/status`,
      headers: auth(token),
      payload: { status: 'converted' },
    });
    expect(res.statusCode).toBe(409);
    expect(res.json().code).toBe('use_convert');
  });

  it('пагинация по (created_at, id) без потерь', async () => {
    await t.db.deleteFrom('leads.leads').execute();
    for (let i = 0; i < 25; i += 1) {
      await insertLead(t.db, {
        source: 'test',
        name: `Клиент ${i}`,
        phoneRaw: '89161112233',
        phoneNorm: '+79161112233',
        email: null,
        message: '',
        consentAt: new Date(),
      });
    }
    await sql`update leads.leads set created_at = '2026-12-01T10:00:00Z'`.execute(t.db);
    const first = await app.inject({ method: 'GET', url: '/v1/leads?limit=10', headers: auth(token) });
    const firstBody = first.json();
    expect(firstBody.items).toHaveLength(10);
    const second = await app.inject({
      method: 'GET',
      url: `/v1/leads?limit=10&cursor=${encodeURIComponent(firstBody.nextCursor)}`,
      headers: auth(token),
    });
    const third = await app.inject({
      method: 'GET',
      url: `/v1/leads?limit=10&cursor=${encodeURIComponent(second.json().nextCursor)}`,
      headers: auth(token),
    });
    const ids = [...firstBody.items, ...second.json().items, ...third.json().items].map((l: { id: string }) => l.id);
    expect(new Set(ids).size).toBe(25);
    expect(third.json().nextCursor).toBeNull();
  });
});
