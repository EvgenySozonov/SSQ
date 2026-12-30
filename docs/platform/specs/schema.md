# Схема БД контура

> Документ генерируется из живой базы, руками не править. Регенерация:
> `cd ../ssq-platform && DATABASE_URL=postgres://ssq:ssq@localhost:5433/ssq node infra/schema-doc.mjs --out ../SSQ-site/docs/platform/specs/schema.md`

Источник истины — миграции `apps/api/src/migrations/*.sql` в репозитории `ssq-platform`;
правила границ (schema на модуль, без междоменных FK) и пояснения к ключам — в [проектном документе](spec001-platform-design.md) (раздел 8).
ER-диаграмма связей, построенная по этому документу, — [schema_erd.md](schema_erd.md).

Схем: 6, таблиц: 17.

## identity

### identity.client_users

| Поле | Тип | NULL | По умолчанию |
|---|---|---|---|
| user_id | uuid | нет | — |
| client_id | uuid | нет | — |

- PK: client_users_pkey — `PRIMARY KEY (user_id)`
- FK: client_users_user_id_fkey — `FOREIGN KEY (user_id) REFERENCES identity.users(id) ON DELETE CASCADE`

### identity.permissions

| Поле | Тип | NULL | По умолчанию |
|---|---|---|---|
| code | text | нет | — |

- PK: permissions_pkey — `PRIMARY KEY (code)`

### identity.role_permissions

| Поле | Тип | NULL | По умолчанию |
|---|---|---|---|
| role_code | text | нет | — |
| permission_code | text | нет | — |

- FK: role_permissions_permission_code_fkey — `FOREIGN KEY (permission_code) REFERENCES identity.permissions(code)`
- PK: role_permissions_pkey — `PRIMARY KEY (role_code, permission_code)`
- FK: role_permissions_role_code_fkey — `FOREIGN KEY (role_code) REFERENCES identity.roles(code)`

### identity.roles

| Поле | Тип | NULL | По умолчанию |
|---|---|---|---|
| code | text | нет | — |
| title | text | нет | — |

- PK: roles_pkey — `PRIMARY KEY (code)`

### identity.sessions

| Поле | Тип | NULL | По умолчанию |
|---|---|---|---|
| id | uuid | нет | — |
| user_id | uuid | нет | — |
| refresh_hash | text | нет | — |
| user_agent | text | да | — |
| created_at | timestamp with time zone | нет | `now()` |
| expires_at | timestamp with time zone | нет | — |
| revoked_at | timestamp with time zone | да | — |

- PK: sessions_pkey — `PRIMARY KEY (id)`
- UNIQUE: sessions_refresh_hash_key — `UNIQUE (refresh_hash)`
- FK: sessions_user_id_fkey — `FOREIGN KEY (user_id) REFERENCES identity.users(id) ON DELETE CASCADE`

Индексы:
- `sessions_user_idx` — sessions_user_idx ON identity.sessions USING btree (user_id)

### identity.user_roles

| Поле | Тип | NULL | По умолчанию |
|---|---|---|---|
| user_id | uuid | нет | — |
| role_code | text | нет | — |
| scope | text | нет | `'all'::text` |

- PK: user_roles_pkey — `PRIMARY KEY (user_id, role_code)`
- FK: user_roles_role_code_fkey — `FOREIGN KEY (role_code) REFERENCES identity.roles(code)`
- CHECK: user_roles_scope_check — `CHECK ((scope = ANY (ARRAY['all'::text, 'own'::text])))`
- FK: user_roles_user_id_fkey — `FOREIGN KEY (user_id) REFERENCES identity.users(id) ON DELETE CASCADE`

### identity.users

| Поле | Тип | NULL | По умолчанию |
|---|---|---|---|
| id | uuid | нет | — |
| email | text | нет | — |
| name | text | нет | — |
| password_hash | text | нет | — |
| status | text | нет | `'active'::text` |
| created_at | timestamp with time zone | нет | `now()` |

- UNIQUE: users_email_key — `UNIQUE (email)`
- PK: users_pkey — `PRIMARY KEY (id)`
- CHECK: users_status_check — `CHECK ((status = ANY (ARRAY['active'::text, 'disabled'::text])))`

## leads

### leads.lead_events

| Поле | Тип | NULL | По умолчанию |
|---|---|---|---|
| id | uuid | нет | `gen_random_uuid()` |
| lead_id | uuid | нет | — |
| kind | text | нет | — |
| from_status | text | да | — |
| to_status | text | да | — |
| actor_user_id | uuid | да | — |
| comment | text | да | — |
| created_at | timestamp with time zone | нет | `now()` |

- FK: lead_events_lead_id_fkey — `FOREIGN KEY (lead_id) REFERENCES leads.leads(id) ON DELETE CASCADE`
- PK: lead_events_pkey — `PRIMARY KEY (id)`

Индексы:
- `lead_events_lead_idx` — lead_events_lead_idx ON leads.lead_events USING btree (lead_id, created_at)

### leads.leads

| Поле | Тип | NULL | По умолчанию |
|---|---|---|---|
| id | uuid | нет | — |
| source | text | нет | — |
| name | text | нет | — |
| phone_raw | text | нет | — |
| phone_norm | text | нет | — |
| email | text | да | — |
| message | text | нет | `''::text` |
| status | text | нет | `'new'::text` |
| owner_user_id | uuid | да | — |
| consent_at | timestamp with time zone | нет | — |
| converted_client_id | uuid | да | — |
| converted_project_id | uuid | да | — |
| created_at | timestamp with time zone | нет | `now()` |
| updated_at | timestamp with time zone | нет | `now()` |

- PK: leads_pkey — `PRIMARY KEY (id)`
- CHECK: leads_status_check — `CHECK ((status = ANY (ARRAY['new'::text, 'contacted'::text, 'qualified'::text, 'converted'::text, 'rejected'::text])))`

Индексы:
- `leads_phone_idx` — leads_phone_idx ON leads.leads USING btree (phone_norm)
- `leads_status_idx` — leads_status_idx ON leads.leads USING btree (status, created_at DESC, id)

## clients

### clients.clients

| Поле | Тип | NULL | По умолчанию |
|---|---|---|---|
| id | uuid | нет | — |
| kind | text | нет | — |
| display_name | text | нет | — |
| inn | text | да | — |
| note | text | да | — |
| created_at | timestamp with time zone | нет | `now()` |

- CHECK: clients_kind_check — `CHECK ((kind = ANY (ARRAY['person'::text, 'company'::text])))`
- PK: clients_pkey — `PRIMARY KEY (id)`

### clients.contacts

| Поле | Тип | NULL | По умолчанию |
|---|---|---|---|
| id | uuid | нет | — |
| client_id | uuid | нет | — |
| full_name | text | нет | — |
| phone_raw | text | да | — |
| phone_norm | text | да | — |
| email | text | да | — |
| role | text | да | — |
| is_primary | boolean | нет | `false` |

- FK: contacts_client_id_fkey — `FOREIGN KEY (client_id) REFERENCES clients.clients(id) ON DELETE CASCADE`
- PK: contacts_pkey — `PRIMARY KEY (id)`

Индексы:
- `contacts_phone_idx` — contacts_phone_idx ON clients.contacts USING btree (phone_norm)

## projects

### projects.project_members

| Поле | Тип | NULL | По умолчанию |
|---|---|---|---|
| project_id | uuid | нет | — |
| user_id | uuid | нет | — |
| role | text | нет | — |
| added_at | timestamp with time zone | нет | `now()` |

- PK: project_members_pkey — `PRIMARY KEY (project_id, user_id)`
- FK: project_members_project_id_fkey — `FOREIGN KEY (project_id) REFERENCES projects.projects(id) ON DELETE CASCADE`
- CHECK: project_members_role_check — `CHECK ((role = ANY (ARRAY['manager'::text, 'foreman'::text, 'accountant'::text, 'viewer'::text])))`

Индексы:
- `project_members_user_idx` — project_members_user_idx ON projects.project_members USING btree (user_id)

### projects.project_stages

| Поле | Тип | NULL | По умолчанию |
|---|---|---|---|
| id | uuid | нет | — |
| project_id | uuid | нет | — |
| title | text | нет | — |
| sort | integer | нет | `0` |
| weight | integer | нет | `0` |
| plan_start | date | да | — |
| plan_finish | date | да | — |

- PK: project_stages_pkey — `PRIMARY KEY (id)`
- FK: project_stages_project_id_fkey — `FOREIGN KEY (project_id) REFERENCES projects.projects(id) ON DELETE CASCADE`

### projects.projects

| Поле | Тип | NULL | По умолчанию |
|---|---|---|---|
| id | uuid | нет | — |
| client_id | uuid | нет | — |
| title | text | нет | — |
| address | text | да | — |
| status | text | нет | `'draft'::text` |
| started_on | date | да | — |
| planned_finish_on | date | да | — |
| created_at | timestamp with time zone | нет | `now()` |

- PK: projects_pkey — `PRIMARY KEY (id)`
- CHECK: projects_status_check — `CHECK ((status = ANY (ARRAY['draft'::text, 'active'::text, 'paused'::text, 'done'::text, 'cancelled'::text])))`

Индексы:
- `projects_client_idx` — projects_client_idx ON projects.projects USING btree (client_id)

## audit

### audit.audit_log

| Поле | Тип | NULL | По умолчанию |
|---|---|---|---|
| id | uuid | нет | `gen_random_uuid()` |
| actor_user_id | uuid | да | — |
| action | text | нет | — |
| entity | text | нет | — |
| entity_id | text | нет | — |
| before | jsonb | да | — |
| after | jsonb | да | — |
| ip | text | да | — |
| created_at | timestamp with time zone | нет | `now()` |

- PK: audit_log_pkey — `PRIMARY KEY (id)`

Индексы:
- `audit_entity_idx` — audit_entity_idx ON audit.audit_log USING btree (entity, entity_id, created_at DESC)

## platform

### platform.outbox

| Поле | Тип | NULL | По умолчанию |
|---|---|---|---|
| id | uuid | нет | `gen_random_uuid()` |
| aggregate | text | нет | — |
| aggregate_id | text | нет | — |
| event | text | нет | — |
| payload | jsonb | нет | `'{}'::jsonb` |
| created_at | timestamp with time zone | нет | `now()` |
| processed_at | timestamp with time zone | да | — |
| attempts | integer | нет | `0` |

- PK: outbox_pkey — `PRIMARY KEY (id)`

Индексы:
- `outbox_pending_idx` — outbox_pending_idx ON platform.outbox USING btree (created_at) WHERE (processed_at IS NULL)

### platform.schema_migrations

| Поле | Тип | NULL | По умолчанию |
|---|---|---|---|
| version | text | нет | — |
| applied_at | timestamp with time zone | да | `now()` |

- PK: schema_migrations_pkey — `PRIMARY KEY (version)`

FK: 10, из них межсхемных: 0 — правило ADR-014 соблюдено.
