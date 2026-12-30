import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from '../src/app.js';
import { createUser, setUserRoles } from '../src/modules/identity/repo.js';
import { startDb, testConfig, type TestDb } from './helpers/db.js';

describe('вход и сессии', () => {
  let t: TestDb;
  let app: Awaited<ReturnType<typeof buildApp>>;

  beforeAll(async () => {
    t = await startDb();
    app = await buildApp({ db: t.db, config: testConfig(t.url) });
    const user = await createUser(t.db, {
      email: 'owner@ssq.test',
      name: 'Владелец',
      password: 'demo-пароль-1',
      roles: [],
    });
    await setUserRoles(t.db, user.id, ['owner']);
  });
  afterAll(async () => {
    if (app) await app.close();
    if (t) await t.stop();
  });

  it('входит с верным паролем и отдаёт cookie', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/v1/auth/login',
      payload: { email: 'owner@ssq.test', password: 'demo-пароль-1' },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().accessToken).toBeTruthy();
    expect(res.json().user.roles).toEqual(['owner']);
    expect(String(res.headers['set-cookie'])).toContain('refresh=');
  });

  it('не пускает с неверным паролем', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/v1/auth/login',
      payload: { email: 'owner@ssq.test', password: 'wrong-password' },
    });
    expect(res.statusCode).toBe(401);
    expect(res.json().code).toBe('invalid_credentials');
  });

  it('обновляет access и ротирует refresh', async () => {
    const login = await app.inject({
      method: 'POST',
      url: '/v1/auth/login',
      payload: { email: 'owner@ssq.test', password: 'demo-пароль-1' },
    });
    const cookie = String(login.headers['set-cookie']).split(';')[0]!;
    const refreshed = await app.inject({ method: 'POST', url: '/v1/auth/refresh', headers: { cookie } });
    expect(refreshed.statusCode).toBe(200);
    expect(refreshed.json().accessToken).toBeTruthy();

    const again = await app.inject({ method: 'POST', url: '/v1/auth/refresh', headers: { cookie } });
    expect(again.statusCode).toBe(401);
    expect(again.json().code).toBe('session_expired');
  });

  it('/v1/me без токена — 401', async () => {
    const res = await app.inject({ method: 'GET', url: '/v1/me' });
    expect(res.statusCode).toBe(401);
  });

  it('выход отзывает сессию', async () => {
    const login = await app.inject({
      method: 'POST',
      url: '/v1/auth/login',
      payload: { email: 'owner@ssq.test', password: 'demo-пароль-1' },
    });
    const cookie = String(login.headers['set-cookie']).split(';')[0]!;
    const out = await app.inject({ method: 'POST', url: '/v1/auth/logout', headers: { cookie } });
    expect(out.statusCode).toBe(204);
    const refreshed = await app.inject({ method: 'POST', url: '/v1/auth/refresh', headers: { cookie } });
    expect(refreshed.statusCode).toBe(401);
  });
});
