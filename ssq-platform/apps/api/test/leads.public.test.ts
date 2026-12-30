import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from '../src/app.js';
import { normalizePhone } from '../src/modules/leads/phone.js';
import { startDb, testConfig, type TestDb } from './helpers/db.js';

describe('нормализация телефона', () => {
  it.each([
    ['8 916 111-22-33', '+79161112233'],
    ['+7 (916) 111 22 33', '+79161112233'],
    ['79161112233', '+79161112233'],
    ['9161112233', '+79161112233'],
  ])('%s → %s', (raw, expected) => {
    expect(normalizePhone(raw)).toBe(expected);
  });
});

describe('публичный приём заявок', () => {
  let t: TestDb;
  let app: Awaited<ReturnType<typeof buildApp>>;

  beforeAll(async () => {
    t = await startDb();
    app = await buildApp({ db: t.db, config: testConfig(t.url) });
  });
  afterAll(async () => {
    if (app) await app.close();
    if (t) await t.stop();
  });

  const payload = {
    name: 'Мария',
    phone: '8 916 111-22-33',
    email: 'maria@example.com',
    message: 'Нужна электрика',
    source: 'hero-cta',
    consent: true,
  };

  it('создаёт заявку и кладёт событие в outbox', async () => {
    const res = await app.inject({ method: 'POST', url: '/v1/leads', payload });
    expect(res.statusCode).toBe(201);
    const { id } = res.json();
    const row = await t.db.selectFrom('leads.leads').selectAll().where('id', '=', id).executeTakeFirstOrThrow();
    expect(row.status).toBe('new');
    expect(row.phone_norm).toBe('+79161112233');
    expect(row.consent_at).toBeTruthy();
    const events = await t.db.selectFrom('leads.lead_events').selectAll().where('lead_id', '=', id).execute();
    expect(events.map((e) => e.kind)).toContain('lead.created');
    const outbox = await t.db.selectFrom('platform.outbox').selectAll().where('aggregate_id', '=', id).execute();
    expect(outbox.some((o) => o.event === 'lead.created')).toBe(true);
  });

  it('без согласия — 400', async () => {
    const res = await app.inject({ method: 'POST', url: '/v1/leads', payload: { ...payload, consent: false } });
    expect(res.statusCode).toBe(400);
    expect(res.json().code).toBe('consent_required');
  });

  it('honeypot: отвечает 201, но не пишет', async () => {
    const before = await t.db.selectFrom('leads.leads').select((eb) => eb.fn.countAll().as('n')).executeTakeFirstOrThrow();
    const res = await app.inject({
      method: 'POST',
      url: '/v1/leads',
      payload: { ...payload, honeypot: 'http://spam' },
    });
    expect(res.statusCode).toBe(201);
    const after = await t.db.selectFrom('leads.leads').select((eb) => eb.fn.countAll().as('n')).executeTakeFirstOrThrow();
    expect(Number(after.n)).toBe(Number(before.n));
  });

});
