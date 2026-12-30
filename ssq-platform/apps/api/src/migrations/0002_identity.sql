create schema if not exists identity;
create table if not exists identity.users (
  id uuid primary key,
  email text not null unique,
  name text not null,
  password_hash text not null,
  status text not null default 'active' check (status in ('active','disabled')),
  created_at timestamptz not null default now()
);
create table if not exists identity.roles (
  code text primary key,
  title text not null
);
create table if not exists identity.permissions (
  code text primary key
);
create table if not exists identity.role_permissions (
  role_code text not null references identity.roles(code),
  permission_code text not null references identity.permissions(code),
  primary key (role_code, permission_code)
);
create table if not exists identity.user_roles (
  user_id uuid not null references identity.users(id) on delete cascade,
  role_code text not null references identity.roles(code),
  scope text not null default 'all' check (scope in ('all','own')),
  primary key (user_id, role_code)
);
create table if not exists identity.client_users (
  user_id uuid primary key references identity.users(id) on delete cascade,
  client_id uuid not null
);
create table if not exists identity.sessions (
  id uuid primary key,
  user_id uuid not null references identity.users(id) on delete cascade,
  refresh_hash text not null unique,
  user_agent text,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  revoked_at timestamptz
);
create index if not exists sessions_user_idx on identity.sessions (user_id);
insert into identity.roles (code, title) values
  ('owner','Владелец'), ('manager','Менеджер'), ('foreman','Прораб'),
  ('accountant','Бухгалтер'), ('client','Клиент')
on conflict (code) do nothing;
insert into identity.permissions (code) values
  ('users.manage'), ('leads.read'), ('leads.write'), ('clients.read'),
  ('clients.write'), ('projects.read'), ('projects.write'), ('audit.read')
on conflict (code) do nothing;
insert into identity.role_permissions (role_code, permission_code) values
  ('owner','users.manage'), ('owner','leads.read'), ('owner','leads.write'),
  ('owner','clients.read'), ('owner','clients.write'), ('owner','projects.read'),
  ('owner','projects.write'), ('owner','audit.read'),
  ('manager','leads.read'), ('manager','leads.write'), ('manager','clients.read'),
  ('manager','clients.write'), ('manager','projects.read'), ('manager','projects.write'),
  ('foreman','projects.read'), ('foreman','projects.write'),
  ('accountant','clients.read'), ('accountant','projects.read')
on conflict do nothing
