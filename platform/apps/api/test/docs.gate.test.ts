import { describe, expect, it } from 'vitest';
import { buildHttp } from '../src/platform/http.js';
import { loadConfig } from '../src/platform/config.js';

function httpConfig(overrides: Record<string, string>) {
  return loadConfig({
    DATABASE_URL: 'postgres://unused:unused@localhost:5432/unused',
    JWT_SECRET: 'test-secret-test-secret',
    ...overrides,
  });
}

describe('документация API', () => {
  it('DOCS_ENABLED=false закрывает UI и схему даже вне production', async () => {
    const app = await buildHttp(httpConfig({ NODE_ENV: 'development', DOCS_ENABLED: 'false' }));
    try {
      expect((await app.inject({ method: 'GET', url: '/docs' })).statusCode).toBe(404);
      expect((await app.inject({ method: 'GET', url: '/docs/json' })).statusCode).toBe(404);
      expect((await app.inject({ method: 'GET', url: '/documentation/json' })).statusCode).toBe(404);
    } finally {
      await app.close();
    }
  });

  it('DOCS_ENABLED=true открывает UI в production', async () => {
    const app = await buildHttp(httpConfig({ NODE_ENV: 'production', DOCS_ENABLED: 'true' }));
    try {
      expect((await app.inject({ method: 'GET', url: '/docs' })).statusCode).toBe(200);
    } finally {
      await app.close();
    }
  });

  it('без флага документация закрыта в production и открыта в development', () => {
    expect(loadConfig({ DATABASE_URL: 'x', JWT_SECRET: 'test-secret-test', NODE_ENV: 'production' }).docsEnabled).toBe(false);
    expect(loadConfig({ DATABASE_URL: 'x', JWT_SECRET: 'test-secret-test', NODE_ENV: 'development' }).docsEnabled).toBe(true);
  });
});
