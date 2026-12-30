import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from '../src/app.js';
import { startDb, testConfig, type TestDb } from './helpers/db.js';
import { makeUser, auth } from './helpers/auth.js';

describe('права и область действия', () => {
  let t: TestDb;
  let app: Awaited<ReturnType<typeof buildApp>>;
  let owner: string, manager: string, foreman: string;
  let managerId: string, foremanId: string;
  let clientId: string, projectId: string;

  beforeAll(async () => {
    t = await startDb();
    app = await buildApp({ db: t.db, config: testConfig(t.url) });
    const o = await makeUser(t.db, app, { email: 'owner@ssq.test', roles: ['owner'] });
    const m = await makeUser(t.db, app, { email: 'manager@ssq.test', roles: ['manager'] });
    const f = await makeUser(t.db, app, { email: 'foreman@ssq.test', roles: ['foreman'] });
    owner = o.accessToken;
    manager = m.accessToken;
    managerId = m.id;
    foreman = f.accessToken;
    foremanId = f.id;

    const client = await app.inject({
      method: 'POST',
      url: '/v1/clients',
      headers: auth(manager),
      payload: { kind: 'person', displayName: 'Ковалёва М.', contacts: [{ fullName: 'Ковалёва', phone: '89161112233' }] },
    });
    clientId = client.json().id;
    const project = await app.inject({
      method: 'POST',
      url: '/v1/projects',
      headers: auth(manager),
      payload: { clientId, title: 'Квартира на Пресне' },
    });
    projectId = project.json().id;
  });
  afterAll(async () => {
    if (app) await app.close();
    if (t) await t.stop();
  });

  it('прораб не видит чужой проект', async () => {
    const list = await app.inject({ method: 'GET', url: '/v1/projects', headers: auth(foreman) });
    expect(list.json().items).toHaveLength(0);
    const one = await app.inject({ method: 'GET', url: `/v1/projects/${projectId}`, headers: auth(foreman) });
    expect(one.statusCode).toBe(403);
    expect(one.json().code).toBe('not_a_member');
  });

  it('после добавления в участники прораб видит проект', async () => {
    await app.inject({
      method: 'POST',
      url: `/v1/projects/${projectId}/members`,
      headers: auth(manager),
      payload: { userId: foremanId, role: 'foreman' },
    });
    const list = await app.inject({ method: 'GET', url: '/v1/projects', headers: auth(foreman) });
    expect(list.json().items).toHaveLength(1);
  });

  it('менеджер видит все проекты', async () => {
    const list = await app.inject({ method: 'GET', url: '/v1/projects', headers: auth(manager) });
    expect(list.json().items).toHaveLength(1);
  });

  it('менеджер не управляет пользователями, владелец — да', async () => {
    const denied = await app.inject({
      method: 'POST',
      url: '/v1/users',
      headers: auth(manager),
      payload: { email: 'x@ssq.test', name: 'X', password: 'demo-пароль-1', roles: ['manager'] },
    });
    expect(denied.statusCode).toBe(403);

    const ok = await app.inject({
      method: 'POST',
      url: '/v1/users',
      headers: auth(owner),
      payload: { email: 'acct@ssq.test', name: 'Бухгалтер', password: 'demo-пароль-1', roles: ['accountant'] },
    });
    expect(ok.statusCode).toBe(201);
  });

  it('участник проекта — менеджер, добавленный при создании', async () => {
    const members = await t.db
      .selectFrom('projects.project_members')
      .selectAll()
      .where('project_id', '=', projectId)
      .execute();
    expect(members.some((m) => m.user_id === managerId && m.role === 'manager')).toBe(true);
  });
});
