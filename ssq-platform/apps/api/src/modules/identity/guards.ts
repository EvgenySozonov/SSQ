import type { FastifyReply, FastifyRequest, preHandlerHookHandler } from 'fastify';
import type { Kysely } from 'kysely';
import type { DB, Permission, Scope } from '../../platform/db-types.js';
import { forbidden, unauthorized } from '../../platform/errors.js';
import { permissionsOfUser, rolesOfUser } from './repo.js';
import type { AccessTokens } from './tokens.js';

export type AuthContext = {
  userId: string;
  roles: string[];
  permissions: Permission[];
  scopes: Record<string, Scope>;
};

declare module 'fastify' {
  interface FastifyRequest {
    auth: AuthContext | null;
  }
}

export function makeAuthenticate(db: Kysely<DB>, tokens: AccessTokens): preHandlerHookHandler {
  return async (request: FastifyRequest, _reply: FastifyReply) => {
    const header = request.headers.authorization;
    if (!header?.startsWith('Bearer ')) throw unauthorized();
    try {
      const claims = await tokens.verify(header.slice('Bearer '.length));
      const [roles, perms] = await Promise.all([rolesOfUser(db, claims.sub), permissionsOfUser(db, claims.sub)]);
      request.auth = { userId: claims.sub, roles, permissions: perms.permissions, scopes: perms.scopes };
    } catch {
      throw unauthorized('invalid_token', 'Токен недействителен');
    }
  };
}

export function requirePermission(permission: Permission): preHandlerHookHandler {
  return async (request: FastifyRequest) => {
    if (!request.auth) throw unauthorized();
    if (!request.auth.permissions.includes(permission)) throw forbidden();
  };
}

export function hasAllScope(auth: AuthContext, permission: Permission): boolean {
  return auth.scopes[permission] === 'all';
}
