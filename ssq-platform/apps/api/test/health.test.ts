import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from '../src/app.js';
import { startDb, testConfig, type TestDb } from './helpers/db.js';

describe('health', () => {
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

  it('отвечает ok', async () => {
    const res = await app.inject({ method: 'GET', url: '/healthz' });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ status: 'ok', db: true });
  });

  it('неизвестный маршрут — 404 с кодом', async () => {
    const res = await app.inject({ method: 'GET', url: '/v1/nope' });
    expect(res.statusCode).toBe(404);
    expect(res.json()).toEqual({ code: 'not_found', message: 'Маршрут не найден' });
  });
});
