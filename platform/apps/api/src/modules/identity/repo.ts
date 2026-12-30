import type { Kysely } from 'kysely';
import type { DB, Permission, Scope } from '../../platform/db-types.js';
import { newId } from '../../platform/ids.js';
import { hashPassword } from './password.js';
import { hashRefreshToken, newRefreshToken } from './tokens.js';

export type UserRow = {
  id: string;
  email: string;
  name: string;
  password_hash: string;
  status: 'active' | 'disabled';
};

export type PublicUser = { id: string; email: string; name: string; roles: string[] };

const DEFAULT_SCOPE: Record<string, Scope> = {
  owner: 'all',
  manager: 'all',
  accountant: 'all',
  foreman: 'own',
  client: 'own',
};

export function defaultScope(role: string): Scope {
  return DEFAULT_SCOPE[role] ?? 'own';
}

export function toPublicUser(user: UserRow, roles: string[]): PublicUser {
  return { id: user.id, email: user.email, name: user.name, roles };
}

export async function findUserByEmail(db: Kysely<DB>, email: string): Promise<UserRow | null> {
  const row = await db
    .selectFrom('identity.users')
    .select(['id', 'email', 'name', 'password_hash', 'status'])
    .where('email', '=', email.trim().toLowerCase())
    .executeTakeFirst();
  return row ?? null;
}

export async function findUserById(db: Kysely<DB>, id: string): Promise<UserRow | null> {
  const row = await db
    .selectFrom('identity.users')
    .select(['id', 'email', 'name', 'password_hash', 'status'])
    .where('id', '=', id)
    .executeTakeFirst();
  return row ?? null;
}

export async function rolesOfUser(db: Kysely<DB>, userId: string): Promise<string[]> {
  const rows = await db
    .selectFrom('identity.user_roles')
    .select('role_code')
    .where('user_id', '=', userId)
    .execute();
  return rows.map((r) => r.role_code);
}

export async function permissionsOfUser(
  db: Kysely<DB>,
  userId: string,
): Promise<{ permissions: Permission[]; scopes: Record<string, Scope> }> {
  const rows = await db
    .selectFrom('identity.user_roles as ur')
    .innerJoin('identity.role_permissions as rp', 'rp.role_code', 'ur.role_code')
    .select(['rp.permission_code', 'ur.scope'])
    .where('ur.user_id', '=', userId)
    .execute();
  const permissions = [...new Set(rows.map((r) => r.permission_code as Permission))];
  const scopes: Record<string, Scope> = {};
  for (const row of rows) {
    const scope = row.scope as Scope;
    scopes[row.permission_code] = scopes[row.permission_code] === 'all' || scope === 'all' ? 'all' : 'own';
  }
  return { permissions, scopes };
}

export async function createUser(
  db: Kysely<DB>,
  input: { email: string; name: string; password: string; roles: string[] },
): Promise<PublicUser> {
  const id = newId();
  const passwordHash = await hashPassword(input.password);
  await db.transaction().execute(async (trx) => {
    await trx
      .insertInto('identity.users')
      .values({
        id,
        email: input.email.trim().toLowerCase(),
        name: input.name,
        password_hash: passwordHash,
        status: 'active',
      })
      .execute();
    if (input.roles.length) {
      await trx
        .insertInto('identity.user_roles')
        .values(input.roles.map((role_code) => ({ user_id: id, role_code, scope: defaultScope(role_code) })))
        .execute();
    }
  });
  return { id, email: input.email.trim().toLowerCase(), name: input.name, roles: input.roles };
}

export async function listUsers(db: Kysely<DB>): Promise<PublicUser[]> {
  const users = await db
    .selectFrom('identity.users')
    .select(['id', 'email', 'name', 'password_hash', 'status'])
    .orderBy('created_at', 'asc')
    .execute();
  const links = await db.selectFrom('identity.user_roles').select(['user_id', 'role_code']).execute();
  return users.map((u) => ({
    id: u.id,
    email: u.email,
    name: u.name,
    roles: links.filter((l) => l.user_id === u.id).map((l) => l.role_code),
  }));
}

export async function setUserRoles(db: Kysely<DB>, userId: string, roles: string[]): Promise<void> {
  await db.transaction().execute(async (trx) => {
    await trx.deleteFrom('identity.user_roles').where('user_id', '=', userId).execute();
    if (roles.length) {
      await trx
        .insertInto('identity.user_roles')
        .values(roles.map((role_code) => ({ user_id: userId, role_code, scope: defaultScope(role_code) })))
        .execute();
    }
  });
}

export async function setUserPassword(db: Kysely<DB>, userId: string, password: string): Promise<void> {
  const passwordHash = await hashPassword(password);
  await db.updateTable('identity.users').set({ password_hash: passwordHash }).where('id', '=', userId).execute();
  await revokeAllSessions(db, userId);
}

export async function createSession(
  db: Kysely<DB>,
  userId: string,
  userAgent: string | null,
  ttlDays = 30,
): Promise<string> {
  const { token, hash } = newRefreshToken();
  const expiresAt = new Date(Date.now() + ttlDays * 24 * 60 * 60 * 1000);
  await db
    .insertInto('identity.sessions')
    .values({ id: newId(), user_id: userId, refresh_hash: hash, user_agent: userAgent, expires_at: expiresAt })
    .execute();
  return token;
}

export async function findSessionByToken(db: Kysely<DB>, token: string) {
  return db
    .selectFrom('identity.sessions')
    .selectAll()
    .where('refresh_hash', '=', hashRefreshToken(token))
    .executeTakeFirst();
}

export async function revokeSession(db: Kysely<DB>, sessionId: string): Promise<void> {
  await db
    .updateTable('identity.sessions')
    .set({ revoked_at: new Date() })
    .where('id', '=', sessionId)
    .where('revoked_at', 'is', null)
    .execute();
}

export async function revokeAllSessions(db: Kysely<DB>, userId: string): Promise<void> {
  await db
    .updateTable('identity.sessions')
    .set({ revoked_at: new Date() })
    .where('user_id', '=', userId)
    .where('revoked_at', 'is', null)
    .execute();
}
