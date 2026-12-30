import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from '../src/app.js';
import { startDb, testConfig, type TestDb } from './helpers/db.js';
import { makeUser, auth } from './helpers/auth.js';

describe('журнал действий', () => {
  let t: TestDb;
  let app: Awaited<ReturnType<typeof buildApp>>;
  let owner: string, foreman: string;

  beforeAll(async () => {
    t = await startDb();
    app = await buildApp({ db: t.db, config: testConfig(t.url) });
    const o = await makeUser(t.db, app, { email: 'owner@ssq.test', roles: ['owner'] });
    const f = await makeUser(t.db, app, { email: 'foreman@ssq.test', roles: ['foreman'] });
    owner = o.accessToken;
    foreman = f.accessToken;
  });
  afterAll(async () => {
    if (app) await app.close();
    if (t) await t.stop();
  });

  it('прораб не читает журнал, владелец читает', async () => {
    const denied = await app.inject({
      method: 'GET',
      url: '/v1/audit?entity=lead&entityId=00000000-0000-7000-8000-000000000000',
      headers: auth(foreman),
    });
    expect(denied.statusCode).toBe(403);

    const ok = await app.inject({
      method: 'GET',
      url: '/v1/audit?entity=lead&entityId=00000000-0000-7000-8000-000000000000',
      headers: auth(owner),
    });
    expect(ok.statusCode).toBe(200);
    expect(ok.json().items).toEqual([]);
  });
});
