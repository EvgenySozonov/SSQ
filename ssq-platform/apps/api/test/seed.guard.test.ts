import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { seedPolicy, targetDescription } from '../src/seed/cli.js';
import { seed } from '../src/seed/seed.js';
import { buildApp } from '../src/app.js';
import { startDb, testConfig, type TestDb } from './helpers/db.js';

describe('защита сида', () => {
  it('в production без --force отказывает', () => {
    const policy = seedPolicy({ NODE_ENV: 'production', SEED_PASSWORD: 'long-enough-1' }, []);
    expect(policy.allowed).toBe(false);
  });

  it('в production с --force и SEED_PASSWORD разрешает этот пароль', () => {
    const policy = seedPolicy({ NODE_ENV: 'production', SEED_PASSWORD: 'long-enough-1' }, ['--force']);
    expect(policy).toEqual({ allowed: true, password: 'long-enough-1' });
  });

  it('в production с --force без пароля отказывает', () => {
    const policy = seedPolicy({ NODE_ENV: 'production' }, ['--force']);
    expect(policy.allowed).toBe(false);
  });

  it('в development работает без переменных', () => {
    const policy = seedPolicy({}, []);
    expect(policy.allowed).toBe(true);
  });

  it('описывает базу без пароля', () => {
    expect(targetDescription('postgres://ssq:secret@db.example:5433/ssq')).toBe('db.example:5433/ssq');
  });
});

describe('сид с заданным паролем', () => {
  let t: TestDb;
  beforeAll(async () => {
    t = await startDb();
  });
  afterAll(async () => {
    if (t) await t.stop();
  });

  it('создаёт пользователей, вход работает только с этим паролем', async () => {
    await seed(t.db, 'seed-пароль-2');
    const app = await buildApp({ db: t.db, config: testConfig(t.url) });
    try {
      const ok = await app.inject({
        method: 'POST',
        url: '/v1/auth/login',
        payload: { email: 'owner@ssq.test', password: 'seed-пароль-2' },
      });
      expect(ok.statusCode).toBe(200);
      const demo = await app.inject({
        method: 'POST',
        url: '/v1/auth/login',
        payload: { email: 'owner@ssq.test', password: 'demo-пароль-1' },
      });
      expect(demo.statusCode).toBe(401);
    } finally {
      await app.close();
    }
  });
});
