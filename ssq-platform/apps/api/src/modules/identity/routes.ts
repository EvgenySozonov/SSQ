import type { FastifyReply } from 'fastify';
import type { Kysely } from 'kysely';
import { z } from 'zod';
import type { App } from '../../platform/http.js';
import type { Config } from '../../platform/config.js';
import type { DB } from '../../platform/db-types.js';
import { makeAuthenticate } from './guards.js';
import { login, logout, me, refresh } from './use-cases.js';
import type { AccessTokens } from './tokens.js';

const REFRESH_COOKIE = 'refresh';
const REFRESH_MAX_AGE = 30 * 24 * 60 * 60;

function setRefreshCookie(reply: FastifyReply, token: string, config: Config): void {
  reply.setCookie(REFRESH_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: config.isProduction,
    path: '/v1/auth',
    maxAge: REFRESH_MAX_AGE,
  });
}

export function registerAuthRoutes(
  app: App,
  deps: { db: Kysely<DB>; tokens: AccessTokens; config: Config },
): void {
  const { db, tokens, config } = deps;
  const authenticate = makeAuthenticate(db, tokens);

  app.post(
    '/v1/auth/login',
    {
      config: { rateLimit: { max: 10, timeWindow: '1 minute' } },
      schema: {
        body: z.object({ email: z.string().email(), password: z.string().min(1) }),
      },
    },
    async (request, reply) => {
      const result = await login(db, tokens, {
        email: request.body.email,
        password: request.body.password,
        userAgent: request.headers['user-agent'] ?? null,
      });
      setRefreshCookie(reply, result.refreshToken, config);
      return reply.send({ accessToken: result.accessToken, user: result.user });
    },
  );

  app.post('/v1/auth/refresh', async (request, reply) => {
    const result = await refresh(db, tokens, request.cookies[REFRESH_COOKIE], request.headers['user-agent'] ?? null);
    setRefreshCookie(reply, result.refreshToken, config);
    return reply.send({ accessToken: result.accessToken });
  });

  app.post('/v1/auth/logout', async (request, reply) => {
    await logout(db, request.cookies[REFRESH_COOKIE]);
    reply.clearCookie(REFRESH_COOKIE, { path: '/v1/auth' });
    return reply.status(204).send();
  });

  app.get('/v1/me', { preHandler: authenticate }, async (request) => me(db, request.auth!.userId));
}
