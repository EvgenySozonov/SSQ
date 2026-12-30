create schema if not exists platform;
create table if not exists platform.outbox (
  id uuid primary key default gen_random_uuid(),
  aggregate text not null,
  aggregate_id text not null,
  event text not null,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  processed_at timestamptz,
  attempts int not null default 0
);
create index if not exists outbox_pending_idx on platform.outbox (created_at) where processed_at is null
