import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from '../src/app.js';
import { startDb, testConfig, type TestDb } from './helpers/db.js';
import { makeUser, auth } from './helpers/auth.js';

describe('конвертация заявки', () => {
  let t: TestDb;
  let app: Awaited<ReturnType<typeof buildApp>>;
  let manager: string;

  beforeAll(async () => {
    t = await startDb();
    app = await buildApp({ db: t.db, config: testConfig(t.url) });
    manager = (await makeUser(t.db, app, { email: 'manager@ssq.test', roles: ['manager'] })).accessToken;
  });
  afterAll(async () => {
    if (app) await app.close();
    if (t) await t.stop();
  });

  async function lead(phone = '89161112233'): Promise<string> {
    const res = await app.inject({
      method: 'POST',
      url: '/v1/leads',
      payload: { name: 'Мария', phone, source: 'hero-cta', consent: true, message: '' },
    });
    const id = res.json().id as string;
    await app.inject({
      method: 'POST',
      url: `/v1/leads/${id}/status`,
      headers: auth(manager),
      payload: { status: 'contacted' },
    });
    return id;
  }

  it('создаёт клиента и проект одной транзакцией', async () => {
    const id = await lead();
    const res = await app.inject({
      method: 'POST',
      url: `/v1/leads/${id}/convert`,
      headers: auth(manager),
      payload: {
        choice: { mode: 'new', client: { kind: 'person', displayName: 'Ковалёва Мария' } },
        project: { title: 'Квартира на Пресне' },
      },
    });
    expect(res.statusCode).toBe(201);
    const { clientId, projectId } = res.json();

    const leadRow = await t.db.selectFrom('leads.leads').selectAll().where('id', '=', id).executeTakeFirstOrThrow();
    expect(leadRow.status).toBe('converted');
    expect(leadRow.converted_client_id).toBe(clientId);
    expect(leadRow.converted_project_id).toBe(projectId);

    const members = await t.db
      .selectFrom('projects.project_members')
      .selectAll()
      .where('project_id', '=', projectId)
      .execute();
    expect(members[0]?.role).toBe('manager');

    const audit = await t.db
      .selectFrom('audit.audit_log')
      .selectAll()
      .where('entity_id', '=', id)
      .where('action', '=', 'lead.converted')
      .execute();
    expect(audit).toHaveLength(1);
  });

  it('повторная конвертация — 409', async () => {
    const id = await lead('89262223344');
    await app.inject({
      method: 'POST',
      url: `/v1/leads/${id}/convert`,
      headers: auth(manager),
      payload: { choice: { mode: 'new', client: { kind: 'person', displayName: 'Дубль' } }, project: { title: 'P' } },
    });
    const again = await app.inject({
      method: 'POST',
      url: `/v1/leads/${id}/convert`,
      headers: auth(manager),
      payload: { choice: { mode: 'new', client: { kind: 'person', displayName: 'Дубль' } }, project: { title: 'P' } },
    });
    expect(again.statusCode).toBe(409);
    expect(again.json().code).toBe('already_converted');
  });

  it('находит существующего клиента по нормализованному телефону', async () => {
    const first = await lead('8 999 000-11-22');
    const converted = await app.inject({
      method: 'POST',
      url: `/v1/leads/${first}/convert`,
      headers: auth(manager),
      payload: { choice: { mode: 'new', client: { kind: 'person', displayName: 'Ковалёва' } }, project: { title: 'Пресня' } },
    });
    const clientId = converted.json().clientId;

    const found = await app.inject({
      method: 'GET',
      url: '/v1/clients/find?phone=%2B7%20(999)%20000%2011%2022',
      headers: auth(manager),
    });
    expect(found.json().client.id).toBe(clientId);

    const second = await lead('89990001122');
    const reused = await app.inject({
      method: 'POST',
      url: `/v1/leads/${second}/convert`,
      headers: auth(manager),
      payload: { choice: { mode: 'existing', clientId }, project: { title: 'Второй объект' } },
    });
    expect(reused.statusCode).toBe(201);
    expect(reused.json().clientId).toBe(clientId);
  });

  it('конвертировать новую заявку нельзя', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/v1/leads',
      payload: { name: 'Новая', phone: '89035556677', source: 'contacts-page', consent: true },
    });
    const id = res.json().id;
    const convert = await app.inject({
      method: 'POST',
      url: `/v1/leads/${id}/convert`,
      headers: auth(manager),
      payload: { choice: { mode: 'new', client: { kind: 'person', displayName: 'X' } }, project: { title: 'P' } },
    });
    expect(convert.statusCode).toBe(409);
    expect(convert.json().code).toBe('invalid_state');
  });
});
