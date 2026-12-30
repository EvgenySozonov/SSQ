import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from '../src/app.js';
import { startDb, testConfig, type TestDb } from './helpers/db.js';
import { seed } from '../src/seed/seed.js';
import { auth } from './helpers/auth.js';

describe('сценарии приёмки среза 1', () => {
  let t: TestDb;
  let app: Awaited<ReturnType<typeof buildApp>>;

  beforeAll(async () => {
    t = await startDb();
    await seed(t.db);
    app = await buildApp({ db: t.db, config: testConfig(t.url) });
  });
  afterAll(async () => {
    if (app) await app.close();
    if (t) await t.stop();
  });

  async function login(email: string): Promise<string> {
    const res = await app.inject({
      method: 'POST',
      url: '/v1/auth/login',
      payload: { email, password: 'demo-пароль-1' },
    });
    expect(res.statusCode).toBe(200);
    return res.json().accessToken as string;
  }

  it('1. владелец создаёт менеджера, менеджер видит заявки', async () => {
    const owner = await login('owner@ssq.test');
    const created = await app.inject({
      method: 'POST',
      url: '/v1/users',
      headers: auth(owner),
      payload: { email: 'new.manager@ssq.test', name: 'Новый менеджер', password: 'demo-пароль-1', roles: ['manager'] },
    });
    expect(created.statusCode).toBe(201);

    const manager = await login('new.manager@ssq.test');
    const leads = await app.inject({ method: 'GET', url: '/v1/leads', headers: auth(manager) });
    expect(leads.statusCode).toBe(200);
    expect(leads.json().items.length).toBeGreaterThanOrEqual(3);
  });

  it('2. заявка с сайта попадает в кабинет', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/v1/leads',
      payload: { name: 'Пётр', phone: '89001234567', source: 'contacts-page', consent: true, message: 'Звонок' },
    });
    expect(res.statusCode).toBe(201);
    const manager = await login('manager@ssq.test');
    const lead = await app.inject({ method: 'GET', url: `/v1/leads/${res.json().id}`, headers: auth(manager) });
    expect(lead.json().status).toBe('new');
  });

  it('3. смена статуса оставляет историю', async () => {
    const manager = await login('manager@ssq.test');
    const list = await app.inject({ method: 'GET', url: '/v1/leads?status=new', headers: auth(manager) });
    const id = list.json().items[0].id as string;
    const changed = await app.inject({
      method: 'POST',
      url: `/v1/leads/${id}/status`,
      headers: auth(manager),
      payload: { status: 'contacted', comment: 'Позвонили' },
    });
    expect(changed.statusCode).toBe(200);
    const events = await app.inject({ method: 'GET', url: `/v1/leads/${id}/events`, headers: auth(manager) });
    expect(events.json().items.at(-1).to_status).toBe('contacted');
  });

  it('4. конвертация создаёт клиента, проект и участие', async () => {
    const manager = await login('manager@ssq.test');
    const list = await app.inject({ method: 'GET', url: '/v1/leads?status=contacted', headers: auth(manager) });
    const id = list.json().items[0].id as string;
    const converted = await app.inject({
      method: 'POST',
      url: `/v1/leads/${id}/convert`,
      headers: auth(manager),
      payload: {
        choice: { mode: 'new', client: { kind: 'person', displayName: 'Новый клиент' } },
        project: { title: 'Новый проект' },
      },
    });
    expect(converted.statusCode).toBe(201);
    const { projectId } = converted.json();
    const project = await app.inject({ method: 'GET', url: `/v1/projects/${projectId}`, headers: auth(manager) });
    expect(project.json().members).toHaveLength(1);
  });

  it('5. прораб не видит заявки и чужой проект', async () => {
    const foreman = await login('foreman@ssq.test');
    const leads = await app.inject({ method: 'GET', url: '/v1/leads', headers: auth(foreman) });
    expect(leads.statusCode).toBe(403);

    const all = await t.db.selectFrom('projects.projects').select('id').execute();
    const owned = await t.db
      .selectFrom('projects.project_members')
      .innerJoin('identity.users', 'identity.users.id', 'projects.project_members.user_id')
      .select('projects.project_members.project_id')
      .where('identity.users.email', '=', 'foreman@ssq.test')
      .execute();
    const foreign = all.find((p) => !owned.some((o) => o.project_id === p.id));
    expect(foreign).toBeTruthy();
    const denied = await app.inject({
      method: 'GET',
      url: `/v1/projects/${foreign!.id}`,
      headers: auth(foreman),
    });
    expect(denied.statusCode).toBe(403);
  });

  it('6. действия попадают в журнал', async () => {
    const owner = await login('owner@ssq.test');
    const rows = await t.db
      .selectFrom('audit.audit_log')
      .select((eb) => eb.fn.countAll().as('n'))
      .executeTakeFirstOrThrow();
    expect(Number(rows.n)).toBeGreaterThan(0);
    const res = await app.inject({
      method: 'GET',
      url: '/v1/audit?entity=user&entityId=00000000-0000-7000-8000-000000000001',
      headers: auth(owner),
    });
    expect(res.statusCode).toBe(200);
  });
});
