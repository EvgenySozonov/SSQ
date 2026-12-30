import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from '../src/app.js';
import { startDb, testConfig, type TestDb } from './helpers/db.js';

/**
 * За Caddy адрес сокета — это адрес контейнера прокси. Без доверия X-Forwarded-For
 * лимит 10/мин превращается в общий на весь сайт, и 11-я заявка за минуту от любого
 * клиента блокирует форму для всех.
 */
describe('IP клиента за обратным прокси', () => {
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

  const lead = (phone: string) => ({
    name: 'Проверка прокси',
    phone,
    source: 'Другое',
    consent: true,
  });

  it('считает лимит по клиенту из X-Forwarded-For, а не по адресу прокси', async () => {
    for (let i = 0; i < 10; i++) {
      const res = await app.inject({
        method: 'POST',
        url: '/v1/leads',
        headers: { 'x-forwarded-for': '10.0.0.1' },
        payload: lead(`+799900000${i}`),
      });
      expect(res.statusCode).toBe(201);
    }

    const sameClient = await app.inject({
      method: 'POST',
      url: '/v1/leads',
      headers: { 'x-forwarded-for': '10.0.0.1' },
      payload: lead('+79990000099'),
    });
    expect(sameClient.statusCode).toBe(429);

    const otherClient = await app.inject({
      method: 'POST',
      url: '/v1/leads',
      headers: { 'x-forwarded-for': '10.0.0.2' },
      payload: lead('+79990000098'),
    });
    expect(otherClient.statusCode).toBe(201);
  });
});
