create schema if not exists leads;
create table if not exists leads.leads (
  id uuid primary key,
  source text not null,
  name text not null,
  phone_raw text not null,
  phone_norm text not null,
  email text,
  message text not null default '',
  status text not null default 'new' check (status in ('new','contacted','qualified','converted','rejected')),
  owner_user_id uuid,
  consent_at timestamptz not null,
  converted_client_id uuid,
  converted_project_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists leads_status_idx on leads.leads (status, created_at desc, id);
create index if not exists leads_phone_idx on leads.leads (phone_norm);
create table if not exists leads.lead_events (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid not null references leads.leads(id) on delete cascade,
  kind text not null,
  from_status text,
  to_status text,
  actor_user_id uuid,
  comment text,
  created_at timestamptz not null default now()
);
create index if not exists lead_events_lead_idx on leads.lead_events (lead_id, created_at)
