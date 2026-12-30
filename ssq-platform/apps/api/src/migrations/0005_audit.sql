create schema if not exists audit;
create table if not exists audit.audit_log (
  id uuid primary key default gen_random_uuid(),
  actor_user_id uuid,
  action text not null,
  entity text not null,
  entity_id text not null,
  before jsonb,
  after jsonb,
  ip text,
  created_at timestamptz not null default now()
);
create index if not exists audit_entity_idx on audit.audit_log (entity, entity_id, created_at desc)
