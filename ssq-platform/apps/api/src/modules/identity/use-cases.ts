import type { Kysely } from 'kysely';
import type { DB } from '../../platform/db-types.js';
import { ApiError, unauthorized } from '../../platform/errors.js';
import { verifyPassword } from './password.js';
import {
  createSession,
  findSessionByToken,
  findUserById,
  findUserByEmail,
  permissionsOfUser,
  revokeSession,
  revokeAllSessions,
  rolesOfUser,
} from './repo.js';
import type { AccessTokens } from './tokens.js';

export type SessionUser = {
  id: string;
  email: string;
  name: string;
  roles: string[];
  permissions: string[];
};

export async function login(
  db: Kysely<DB>,
  tokens: AccessTokens,
  input: { email: string; password: string; userAgent: string | null },
): Promise<{ accessToken: string; refreshToken: string; user: SessionUser }> {
  const user = await findUserByEmail(db, input.email);
  if (!user || user.status !== 'active' || !(await verifyPassword(user.password_hash, input.password))) {
    throw unauthorized('invalid_credentials', 'Неверный email или пароль');
  }
  const [roles, perms] = await Promise.all([rolesOfUser(db, user.id), permissionsOfUser(db, user.id)]);
  const accessToken = await tokens.sign({ sub: user.id, roles });
  const refreshToken = await createSession(db, user.id, input.userAgent);
  return {
    accessToken,
    refreshToken,
    user: { id: user.id, email: user.email, name: user.name, roles, permissions: perms.permissions },
  };
}

export async function refresh(
  db: Kysely<DB>,
  tokens: AccessTokens,
  refreshToken: string | undefined,
  userAgent: string | null,
): Promise<{ accessToken: string; refreshToken: string }> {
  if (!refreshToken) throw unauthorized('no_refresh', 'Нет сессии');
  const session = await findSessionByToken(db, refreshToken);
  if (!session || session.revoked_at || session.expires_at.getTime() < Date.now()) {
    throw unauthorized('session_expired', 'Сессия истекла');
  }
  const user = await findUserById(db, session.user_id);
  if (!user || user.status !== 'active') throw unauthorized('session_expired', 'Сессия истекла');
  await revokeSession(db, session.id);
  const roles = await rolesOfUser(db, user.id);
  const accessToken = await tokens.sign({ sub: user.id, roles });
  const nextRefresh = await createSession(db, user.id, userAgent);
  return { accessToken, refreshToken: nextRefresh };
}

export async function logout(db: Kysely<DB>, refreshToken: string | undefined): Promise<void> {
  if (!refreshToken) return;
  const session = await findSessionByToken(db, refreshToken);
  if (session) await revokeSession(db, session.id);
}

export async function logoutAll(db: Kysely<DB>, userId: string): Promise<void> {
  await revokeAllSessions(db, userId);
}

export async function me(db: Kysely<DB>, userId: string): Promise<SessionUser> {
  const user = await findUserById(db, userId);
  if (!user) throw new ApiError(404, 'not_found', 'Пользователь не найден');
  const [roles, perms] = await Promise.all([rolesOfUser(db, userId), permissionsOfUser(db, userId)]);
  return { id: user.id, email: user.email, name: user.name, roles, permissions: perms.permissions };
}
