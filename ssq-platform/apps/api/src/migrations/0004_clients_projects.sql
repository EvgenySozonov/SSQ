create schema if not exists clients;
create table if not exists clients.clients (
  id uuid primary key,
  kind text not null check (kind in ('person','company')),
  display_name text not null,
  inn text,
  note text,
  created_at timestamptz not null default now()
);
create table if not exists clients.contacts (
  id uuid primary key,
  client_id uuid not null references clients.clients(id) on delete cascade,
  full_name text not null,
  phone_raw text,
  phone_norm text,
  email text,
  role text,
  is_primary boolean not null default false
);
create index if not exists contacts_phone_idx on clients.contacts (phone_norm);
create schema if not exists projects;
create table if not exists projects.projects (
  id uuid primary key,
  client_id uuid not null,
  title text not null,
  address text,
  status text not null default 'draft' check (status in ('draft','active','paused','done','cancelled')),
  started_on date,
  planned_finish_on date,
  created_at timestamptz not null default now()
);
create index if not exists projects_client_idx on projects.projects (client_id);
create table if not exists projects.project_members (
  project_id uuid not null references projects.projects(id) on delete cascade,
  user_id uuid not null,
  role text not null check (role in ('manager','foreman','accountant','viewer')),
  added_at timestamptz not null default now(),
  primary key (project_id, user_id)
);
create index if not exists project_members_user_idx on projects.project_members (user_id);
create table if not exists projects.project_stages (
  id uuid primary key,
  project_id uuid not null references projects.projects(id) on delete cascade,
  title text not null,
  sort int not null default 0,
  weight int not null default 0,
  plan_start date,
  plan_finish date
)
