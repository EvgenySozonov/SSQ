import type { Kysely } from 'kysely';
import type { App } from '../../src/platform/http.js';
import type { DB } from '../../src/platform/db-types.js';
import { createUser, setUserRoles } from '../../src/modules/identity/repo.js';

export async function makeUser(
  db: Kysely<DB>,
  app: App,
  input: { email: string; name?: string; password?: string; roles: string[] },
): Promise<{ id: string; accessToken: string; cookie: string }> {
  const password = input.password ?? 'demo-пароль-1';
  const user = await createUser(db, {
    email: input.email,
    name: input.name ?? input.email,
    password,
    roles: [],
  });
  await setUserRoles(db, user.id, input.roles);
  const res = await app.inject({
    method: 'POST',
    url: '/v1/auth/login',
    payload: { email: input.email, password },
  });
  if (res.statusCode !== 200) throw new Error(`login failed: ${res.statusCode} ${res.body}`);
  const setCookie = res.headers['set-cookie'];
  const cookieHeader = Array.isArray(setCookie) ? setCookie[0] : setCookie;
  return {
    id: user.id,
    accessToken: res.json().accessToken as string,
    cookie: (cookieHeader ?? '').split(';')[0] ?? '',
  };
}

export const auth = (token: string) => ({ authorization: `Bearer ${token}` });
