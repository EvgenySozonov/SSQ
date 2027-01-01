# platform — операционный контур «Умного квадрата»

Модульный монолит (API), внутренний кабинет и ЛК клиента. Живёт в монорепо SSQ с 2027-01-01
(отдельный репозиторий `ssq-platform` удалён, история сохранена через `git subtree` — [ADR-019](../docs/adr/common/adr019-monorepo-ssq.md)). Решения — в докax монорепо:
[`docs/adr/platform/`](../docs/adr/platform/) (ADR-014, ADR-015, ADR-017), проектный документ —
[`spec001-platform-design.md`](../docs/platform/specs/spec001-platform-design.md),
план выката — [`plan002-vps-rollout.md`](../docs/platform/plans/plan002-vps-rollout.md).

## Запуск

```bash
npm install
docker compose -f infra/docker-compose.yml up -d
cp .env.example .env      # заполнить JWT_SECRET; .env переопределяет окружение оболочки
npm run dev:api           # http://localhost:3000, Swagger — /docs
```

Тесты: `npm test`. Миграции применяются при старте API (под advisory-локом), сид — `npm run seed -w apps/api`.

## Выкат (VPS Beget, `31.128.47.93`)

Прод: `https://api.smart-square.ru` (API) и `https://admin.smart-square.ru` (кабинет сотрудников).
Caddy (TLS, reverse-proxy) → `api` → `postgres` + `admin` (статика Vite), всё в Docker Compose
(`infra/compose.prod.yml`), файлы на сервере — в `/opt/ssq` (копия из git, на сервере не правятся).

1. CI (`.github/workflows/deploy.yml`) после зелёного `ci` на `main` собирает образ
   `ghcr.io/evgenysozonov/ssq-platform-api:<sha12>` и вызывает деплой:
   `ssh deploy@31.128.47.93 <sha>` — ключ ограничен forced command `/opt/ssq/bin/deploy` (без pty и forwardов).
2. `deploy` тянет образ, перезапускает `api`, ждёт `/healthz` до 120 с; при провале — откат на тег из
   `/opt/ssq/last-good-tag` и печать последних строк логов.
3. **Откат вручную:** `ssh deploy@31.128.47.93 <sha>` с нужным тегом. Схема БД откатом не откатывается —
   миграции пишутся по принципу expand/contract.

Файлы на сервере — копии из репозитория (`/opt/ssq/compose.prod.yml`, `Caddyfile`, `bin/deploy`, `bin/backup.sh`).
**Изменили `infra/*` — переустановите их на сервер** (`rsync` + `install -o root -g deploy`), иначе деплой
поднимет старые версии. `deploy.sh` сам пересоздаёт `caddy`: Caddyfile примонтирован файлом, при замене
меняется inode и работающий Caddy продолжает читать старый конфиг.

Секреты — только `/opt/ssq/.env` (640 root:deploy) и GitHub Secrets (`DEPLOY_SSH_KEY`, `DEPLOY_KNOWN_HOSTS`).
`DOCS_ENABLED=false` в production закрывает `/docs` и схему OpenAPI.

## Гейт схемы БД

Документ схемы ([`schema.md`](../docs/platform/specs/schema.md), ER-диаграмма — [`schema_erd.md`](../docs/platform/specs/schema_erd.md)) сверяется с миграциями:

```bash
npm run schema:gate     # чистая база → миграции → diff документа; код 1 при расхождении
npm run schema:update   # перезаписать документ после осознанной миграции
```

База для сверки всегда чистая: если локальный `infra/docker-compose.yml` поднят, гейт работает во временной базе
внутри него (`create database` → миграции → `drop database`, ~2–3 с); если нет — поднимает одноразовый `postgres:18`.
В рабочей базе разработчика сверять нельзя: ручные `alter` и недокатанные миграции сделали бы гейт недостоверным.

Гейт обязателен в конце каждой фазы, затрагивающей `apps/api/src/migrations`: он ловит случай, когда структура изменилась, а документ остался прежним.

## Бэкап и восстановление

- `infra/backup.sh` → `/var/backups/ssq/ssq-YYYY-MM-DD.dump` (`pg_dump -Fc`), ротация 14 дней,
  выгрузка в S3 Beget через rclone (remote `s3:beget-ssq`); таймер `ssq-backup.timer` — 03:30 UTC.
- Перед дампом проверяется свободное место на разделе с бэкапами: меньше `MIN_FREE_MB` (по умолчанию 1024) —
  прогон отказывает с кодом 1, дамп не создаётся (таймер помечает сервис упавшим).
- Проверка дампа: `docker exec -i ssq-postgres-1 pg_restore --list < /var/backups/ssq/<файл>`.
- Восстановление: поднять чистый `postgres:18`, затем
  `docker exec -i <контейнер> pg_restore -U postgres -d postgres --no-owner < /var/backups/ssq/<файл>`.
