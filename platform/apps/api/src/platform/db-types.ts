import type { ColumnType, Generated } from 'kysely';

export type LeadStatus = 'new' | 'contacted' | 'qualified' | 'converted' | 'rejected';
export type ProjectRole = 'manager' | 'foreman' | 'accountant' | 'viewer';
export type Permission =
  | 'users.manage'
  | 'leads.read'
  | 'leads.write'
  | 'clients.read'
  | 'clients.write'
  | 'projects.read'
  | 'projects.write'
  | 'audit.read';

export type Scope = 'all' | 'own';

export interface UsersTable {
  id: string;
  email: string;
  name: string;
  password_hash: string;
  status: 'active' | 'disabled';
  created_at: Generated<Date>;
}

export interface RolesTable {
  code: string;
  title: string;
}

export interface PermissionsTable {
  code: string;
}

export interface RolePermissionsTable {
  role_code: string;
  permission_code: string;
}

export interface UserRolesTable {
  user_id: string;
  role_code: string;
  scope: Scope;
}

export interface ClientUsersTable {
  user_id: string;
  client_id: string;
}

export interface SessionsTable {
  id: string;
  user_id: string;
  refresh_hash: string;
  user_agent: string | null;
  created_at: Generated<Date>;
  expires_at: Date;
  revoked_at: ColumnType<Date | null, Date | null, Date | null>;
}

export interface LeadsTable {
  id: string;
  source: string;
  name: string;
  phone_raw: string;
  phone_norm: string;
  email: string | null;
  message: string;
  status: LeadStatus;
  owner_user_id: string | null;
  consent_at: Date;
  converted_client_id: string | null;
  converted_project_id: string | null;
  created_at: Generated<Date>;
  updated_at: Generated<Date>;
}

export interface LeadEventsTable {
  id: Generated<string>;
  lead_id: string;
  kind: string;
  from_status: LeadStatus | null;
  to_status: LeadStatus | null;
  actor_user_id: string | null;
  comment: string | null;
  created_at: Generated<Date>;
}

export interface ClientsTable {
  id: string;
  kind: 'person' | 'company';
  display_name: string;
  inn: string | null;
  note: string | null;
  created_at: Generated<Date>;
}

export interface ContactsTable {
  id: string;
  client_id: string;
  full_name: string;
  phone_norm: string | null;
  phone_raw: string | null;
  email: string | null;
  role: string | null;
  is_primary: boolean;
}

export interface ProjectsTable {
  id: string;
  client_id: string;
  title: string;
  address: string | null;
  status: 'draft' | 'active' | 'paused' | 'done' | 'cancelled';
  started_on: Date | null;
  planned_finish_on: Date | null;
  created_at: Generated<Date>;
}

export interface ProjectMembersTable {
  project_id: string;
  user_id: string;
  role: ProjectRole;
  added_at: Generated<Date>;
}

export interface ProjectStagesTable {
  id: string;
  project_id: string;
  title: string;
  sort: number;
  weight: number;
  plan_start: Date | null;
  plan_finish: Date | null;
}

export interface AuditLogTable {
  id: Generated<string>;
  actor_user_id: string | null;
  action: string;
  entity: string;
  entity_id: string;
  before: unknown | null;
  after: unknown | null;
  ip: string | null;
  created_at: Generated<Date>;
}

export interface SchemaMigrationsTable {
  version: string;
  applied_at: Generated<Date>;
}

export interface OutboxTable {
  id: Generated<string>;
  aggregate: string;
  aggregate_id: string;
  event: string;
  payload: unknown;
  created_at: Generated<Date>;
  processed_at: Date | null;
  attempts: Generated<number>;
}

export interface DB {
  'identity.users': UsersTable;
  'identity.roles': RolesTable;
  'identity.permissions': PermissionsTable;
  'identity.role_permissions': RolePermissionsTable;
  'identity.user_roles': UserRolesTable;
  'identity.client_users': ClientUsersTable;
  'identity.sessions': SessionsTable;
  'leads.leads': LeadsTable;
  'leads.lead_events': LeadEventsTable;
  'clients.clients': ClientsTable;
  'clients.contacts': ContactsTable;
  'projects.projects': ProjectsTable;
  'projects.project_members': ProjectMembersTable;
  'projects.project_stages': ProjectStagesTable;
  'audit.audit_log': AuditLogTable;
  'platform.schema_migrations': SchemaMigrationsTable;
  'platform.outbox': OutboxTable;
}
