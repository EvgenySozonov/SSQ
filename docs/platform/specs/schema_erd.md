# ER-диаграмма схемы БД контура

Дата: 2026-12-30 · Источник: [schema.md](schema.md) (генерируется из живой базы, 6 схем, 17 таблиц, 10 FK).

Диаграмма построена по [schema.md](schema.md) вручную: генератор её не выдаёт. При изменении схемы
сначала обновляется [schema.md](schema.md) (`npm run schema:update` в `ssq-platform`), затем — этот файл.

Решение о границах — [ADR-014](../../adr/platform/adr014-operational-monolith.md): schema на модуль,
междоменных FK нет. Решения по ключам и ПДн — в [проектном документе](spec001-platform-design.md) (раздел 8).

## Легенда

| Схема | Таблицы |
|---|---|
| `identity` | users, sessions, roles, permissions, role_permissions, user_roles, client_users |
| `leads` | leads, lead_events |
| `clients` | clients, contacts |
| `projects` | projects, project_members, project_stages |
| `audit` | audit_log |
| `platform` | outbox, schema_migrations |

Типы: `timestamptz` = `timestamp with time zone`, `int` = `integer`, `bool` = `boolean`.
Связь сплошная (`||--o{`) — объявленный FK, каскад указан в списке ниже; пунктирная (`||..o{`) —
ссылка значением между схемами (FK нет, целостность держит приложение, ADR-014).

```mermaid
erDiagram
  users {
    uuid id PK
    text email UK
    text name
    text password_hash
    text status
    timestamptz created_at
  }
  sessions {
    uuid id PK
    uuid user_id FK
    text refresh_hash UK
    text user_agent
    timestamptz created_at
    timestamptz expires_at
    timestamptz revoked_at
  }
  roles {
    text code PK
    text title
  }
  permissions {
    text code PK
  }
  role_permissions {
    text role_code PK,FK
    text permission_code PK,FK
  }
  user_roles {
    uuid user_id PK,FK
    text role_code PK,FK
    text scope
  }
  client_users {
    uuid user_id PK,FK
    uuid client_id
  }

  leads {
    uuid id PK
    text source
    text name
    text phone_raw
    text phone_norm
    text email
    text message
    text status
    uuid owner_user_id
    timestamptz consent_at
    uuid converted_client_id
    uuid converted_project_id
    timestamptz created_at
    timestamptz updated_at
  }
  lead_events {
    uuid id PK
    uuid lead_id FK
    text kind
    text from_status
    text to_status
    uuid actor_user_id
    text comment
    timestamptz created_at
  }

  clients {
    uuid id PK
    text kind
    text display_name
    text inn
    text note
    timestamptz created_at
  }
  contacts {
    uuid id PK
    uuid client_id FK
    text full_name
    text phone_raw
    text phone_norm
    text email
    text role
    bool is_primary
  }

  projects {
    uuid id PK
    uuid client_id
    text title
    text address
    text status
    date started_on
    date planned_finish_on
    timestamptz created_at
  }
  project_members {
    uuid project_id PK,FK
    uuid user_id PK
    text role
    timestamptz added_at
  }
  project_stages {
    uuid id PK
    uuid project_id FK
    text title
    int sort
    int weight
    date plan_start
    date plan_finish
  }

  audit_log {
    uuid id PK
    uuid actor_user_id
    text action
    text entity
    text entity_id
    jsonb before
    jsonb after
    text ip
    timestamptz created_at
  }

  outbox {
    uuid id PK
    text aggregate
    text aggregate_id
    text event
    jsonb payload
    timestamptz created_at
    timestamptz processed_at
    int attempts
  }
  schema_migrations {
    text version PK
    timestamptz applied_at
  }

  users ||--o{ sessions : "user_id"
  users ||--o{ user_roles : "user_id"
  roles ||--o{ user_roles : "role_code"
  roles ||--o{ role_permissions : "role_code"
  permissions ||--o{ role_permissions : "permission_code"
  users ||--o| client_users : "user_id"
  leads ||--o{ lead_events : "lead_id"
  clients ||--o{ contacts : "client_id"
  projects ||--o{ project_members : "project_id"
  projects ||--o{ project_stages : "project_id"

  users ||..o{ leads : "owner_user_id"
  users ||..o{ lead_events : "actor_user_id"
  users ||..o{ project_members : "user_id"
  users ||..o{ audit_log : "actor_user_id"
  clients ||..o{ client_users : "client_id"
  clients ||..o{ projects : "client_id"
  leads ||..o| clients : "converted_client_id"
  leads ||..o| projects : "converted_project_id"
```

## Объявленные FK (10)

| Таблица | Поле | → | On delete |
|---|---|---|---|
| identity.sessions | user_id | identity.users(id) | CASCADE |
| identity.user_roles | user_id | identity.users(id) | CASCADE |
| identity.user_roles | role_code | identity.roles(code) | — |
| identity.role_permissions | role_code | identity.roles(code) | — |
| identity.role_permissions | permission_code | identity.permissions(code) | — |
| identity.client_users | user_id | identity.users(id) | CASCADE |
| leads.lead_events | lead_id | leads.leads(id) | CASCADE |
| clients.contacts | client_id | clients.clients(id) | CASCADE |
| projects.project_members | project_id | projects.projects(id) | CASCADE |
| projects.project_stages | project_id | projects.projects(id) | CASCADE |

Межсхемных FK — 0, правило ADR-014 соблюдено (та же строка печатается в конце [schema.md](schema.md)).

## Связи значением между схемами (FK нет)

| Таблица | Поле | → |
|---|---|---|
| leads.leads | owner_user_id | identity.users(id) |
| leads.leads | converted_client_id | clients.clients(id) |
| leads.leads | converted_project_id | projects.projects(id) |
| leads.lead_events | actor_user_id | identity.users(id) |
| identity.client_users | client_id | clients.clients(id) |
| projects.projects | client_id | clients.clients(id) |
| projects.project_members | user_id | identity.users(id) |
| audit.audit_log | actor_user_id | identity.users(id) |
