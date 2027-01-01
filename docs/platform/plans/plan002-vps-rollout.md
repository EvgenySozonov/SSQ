# Выкат контура на VPS — API и PostgreSQL. План реализации

**Дата:** 2026-12-28

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** API контура и PostgreSQL работают на VPS Beget по `https://api.smart-square.ru` с TLS, автоматическим деплоем из GitHub Actions, откатом по тегу и ежедневным бэкапом. Кабинет и ЛК в этот заход не выкатываются.

**Architecture:** Docker Compose (`caddy`, `api`, `postgres`) на одном сервере; образ API собирается в GitHub Actions и публикуется в GHCR; деплой — SSH-ключом с forced command. Рамки — [ADR-017](../../adr/platform/adr017-vps-docker-deploy.md), [ADR-014](../../adr/platform/adr014-operational-monolith.md), [ADR-015](../../adr/platform/adr015-two-repos-three-deploys.md), [ADR-016](../../adr/site/adr016-site-form-proxy-to-api.md).

**Tech Stack:** Ubuntu 26.04 LTS, Docker Engine + Compose v2, Caddy 2, Node.js 24, PostgreSQL 18, GitHub Actions, GHCR, rclone (S3 Beget).

**Spec:** [spec001-platform-design.md](../specs/spec001-platform-design.md) (п. 10–11), [ADR-017](../../adr/platform/adr017-vps-docker-deploy.md).

## Global Constraints

- Сервер: `31.128.47.93`, Ubuntu 26.04, 2 vCPU, 1.9 ГиБ RAM, 29 ГБ. Доступ: `ssh ssq-vps` (пользователь `ubuntu`, sudo без пароля, ключ `~/.ssh/ssq_vps_ed25519`), root закрыт, пароли выключены, ufw 22/80/443, fail2ban активен.
- Репозиторий кода: `/Users/mac/Documents/_Projects/ssq-platform` (npm workspaces, lock — `package-lock.json`; запись «pnpm» в плане среза 1 и в ADR-015 устарела).
- **Сборка API в образ — не тем же `tsc`, что для разработки.** `apps/api/tsconfig.json` имеет `rootDir: "."` и `include: ["src/**/*.ts","test/**/*.ts"]` (`apps/api/tsconfig.json:5,8`), поэтому `npm run build` кладёт результат в `dist/src/server.js`, а `dist/server.js` не существует. Нужен отдельный `tsconfig.build.json` (`rootDir: "src"`, `include: ["src/**/*.ts"]`).
- **Миграции — `.sql`-файлы, `tsc` их не копирует.** `runMigrations` читает каталог `<dir dist>/../migrations` от `import.meta.url` (`apps/api/src/platform/migrate.ts:7`): в контейнере это `dist/migrations`. Копирование — шаг Dockerfile, иначе `ENOENT` при старте.
- **Тесты в образ не входят.** Все тесты API поднимают `postgres:18` через Testcontainers (`apps/api/test/helpers/db.ts:1,22-26`), Docker-демона внутри `docker build` нет.
- Секреты — только `/opt/ssq/.env` (`640 root:deploy`) и GitHub Secrets; в git — пример переменных без значений.
- Деплой только с `main`; откат — предыдущий тег `sha`. Один экземпляр API (миграции при старте не должны идти параллельно — см. Task 4).
- Порты `api` и `postgres` наружу не публикуются; единственная точка входа — Caddy (80/443).
- Всё, что можно проверить командой, проверяется командой; «настроено» без вывода — не считается.

## Review Focus

1. **Ключ деплоя.** Ключ CI живёт в `authorized_keys` с `command="/opt/ssq/bin/deploy",restrict`; без аргумента перезапускает последний удачный тег (идемпотентный рестарт), с аргументом принимает только `^[0-9a-f]{7,40}$`. Попытка выполнить чужую команду (`ssh deploy@host '; rm -rf /'`) доходит до `deploy.sh` как невалидный аргумент и отклоняется.
2. **Утечка секретов в образ.** В образе нет env-файла и devDependencies (`npm ci --omit=dev` для рантайма); `docker history` не показывает секретов; env-файл не попадает в контекст сборки.
3. **PostgreSQL.** Пароль не `ssq`, порт не опубликован, `POSTGRES_HOST_AUTH_METHOD` не задан, том `pgdata` переживает `docker compose down`.
4. **Отказ и откат.** Падение healthcheck после `up -d` возвращает предыдущий тег автоматически; после `systemctl reboot` поднимаются **все три** сервиса (`restart: unless-stopped` у каждого).
5. **fail2ban против CI.** Серия неудачных авторизаций из CI блокирует IP раннера на час; ключ проверяется до выката, `maxretry`/`bantime` настроены.
6. **Сеть.** `postgres` — только во внутренней сети; `api` — внутренняя + default (воркеру нужен egress до `api.telegram.org`, `apps/api/src/workers/notify.ts`); `caddy` — default, иначе `api:3000` не резолвится.

---

### Task 1: DNS

**Files:** нет (панель reg.ru).

- [ ] **Step 1:** Владелец добавляет запись в зоне `smart-square.ru` (reg.ru → «Управление зоной»): поддомен `api`, тип `A`, значение `31.128.47.93`, TTL 300.
- [ ] **Step 2:** Проверка: `dig @ns1.reg.ru api.smart-square.ru A +short` → `31.128.47.93`; `dig @8.8.8.8 api.smart-square.ru +short` после распространения.

### Task 2: Подготовка сервера

**Files:** сервер `/etc/`, `/opt/ssq/`.

**Produces:** swap 2 ГиБ, Docker Engine + compose plugin, пользователь `deploy`, каталог `/opt/ssq` с правами под деплой, ограничение журналов.

- [ ] **Step 1:** swap: `fallocate -l 2G /swapfile`, `chmod 600`, `mkswap`, `swapon`, запись в `/etc/fstab`; проверка `swapon --show`.
- [ ] **Step 2:** Docker: официальный `get.docker.com`, `docker compose version` ≥ 2.24; `systemctl enable --now docker`.
- [ ] **Step 3:** `useradd -m -G docker deploy`; `/home/deploy/.ssh/authorized_keys` — публичный ключ CI с `command="/opt/ssq/bin/deploy",restrict,no-agent-forwarding,no-port-forwarding,no-pty`; `/opt/ssq/bin/deploy` должен существовать **до** первого `ssh deploy@host`, иначе forced command не запустится (порядок: каталог → скрипт → ключ).
- [ ] **Step 4:** `/opt/ssq` — `750 root:deploy`; `bin/` — `750 root:deploy`; env-файл — `640 root:deploy` (иначе `docker compose` под пользователем `deploy` не прочитает `env_file`); `deploy.lock` — `660 root:deploy` (по умолчанию `/var/lock` — `0775 root:root`, файл там создать нельзя); `last-good-tag` — `664 root:deploy`; `ghcr.token` — `600 deploy:deploy` (файл читает `deploy.sh` под пользователем `deploy`; root-only его бы не отдал).
- [ ] **Step 5:** Ротация: `/etc/docker/daemon.json` → `log-driver: json-file`, `max-size: 10m`, `max-file: 3`; journald `SystemMaxUse=200M`; `systemctl restart docker`.
- [ ] **Step 6:** fail2ban: `/etc/fail2ban/jail.d/ssq.local` → `maxretry=5`, `bantime=1h`, `findtime=10m`; `fail2ban-client status sshd`.
- [ ] **Step 7:** `apt install unattended-upgrades` (только security); `unattended-upgrade --dry-run`.
- [ ] **Step 8:** Установка infra-файлов из репозитория контура: `rsync -a infra/compose.prod.yml infra/Caddyfile` в `/opt/ssq/`, `infra/deploy.sh infra/backup.sh` в `/opt/ssq/bin/`, `chown root:deploy`, `chmod 750`; systemd-юниты `ssq-backup.service`/`.timer`. Файлы на сервере — копия из git, править их на сервере запрещено.

### Task 3: Артефакты деплоя в репозитории контура

**Files:**
- Create: `apps/api/Dockerfile`, `apps/api/tsconfig.build.json`, `.dockerignore`, `infra/compose.prod.yml`, `infra/Caddyfile`, `infra/deploy.sh`, `infra/backup.sh`, `infra/systemd/ssq-backup.{service,timer}`
- Modify: `apps/api/package.json` (`build:docker` → `tsc -p tsconfig.build.json`), пример переменных окружения

**Interfaces:**
- Produces: образ `ghcr.io/<owner>/ssq-platform-api:<sha>` с `dist/server.js`, `dist/migrations/*.sql`; сервисы `caddy`, `api`, `postgres`; скрипты `/opt/ssq/bin/deploy` и `/opt/ssq/bin/backup.sh`.

- [ ] **Step 1:** `apps/api/tsconfig.build.json` — `extends ./tsconfig.json`, `outDir: dist`, `rootDir: src`, `include: ["src/**/*.ts"]`; `package.json` → `"build:docker": "tsc -p tsconfig.build.json"`.
- [ ] **Step 2:** `apps/api/Dockerfile`, multi-stage `node:24-bookworm-slim`:
  - builder: `npm ci --workspace apps/api --include-workspace-root` → `npm run build:docker -w apps/api` → `cp -r apps/api/src/migrations apps/api/dist/migrations`;
  - runtime: `npm ci --omit=dev --workspace apps/api --include-workspace-root` (workspace-зависимости хойстятся в корневой `node_modules` — в `apps/api/node_modules` их нет) → копировать корневые `node_modules`, `package.json`, `apps/api/dist`; `.sql` уже внутри `dist`;
  - `USER node`, `ENV NODE_ENV=production`, `CMD ["node","dist/server.js"]`;
  - healthcheck в compose — через node, а не curl/wget (в `bookworm-slim` их нет, проверено).
- [ ] **Step 3:** `.dockerignore` — `node_modules`, `dist`, `.git`, env-файлов, `apps/admin`, `coverage`, `test`.
- [ ] **Step 4:** `infra/compose.prod.yml`:
  - `postgres`: `postgres:18`, `POSTGRES_USER=ssq`, `POSTGRES_DB=ssq`, `POSTGRES_PASSWORD` из env-файла, том `pgdata`, healthcheck `pg_isready`, `mem_limit 768m`, `shm_size 128m`, `restart: unless-stopped`, сеть `internal` (без публикации портов);
  - `api`: `image: ${API_IMAGE}`, `depends_on: postgres: service_healthy`, healthcheck `["CMD","node","-e","fetch('http://127.0.0.1:3000/healthz').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]`, `mem_limit 640m`, `restart: unless-stopped`, `env_file: .env`, сети `internal` + `default`;
  - `caddy`: `caddy:2-alpine`, порты 80/443, тома `Caddyfile`, `caddy_data`, `caddy_config`, `mem_limit 128m`, `restart: unless-stopped`, сеть `default`;
  - сети: `default` (bridge), `internal` (`internal: true` — только postgres↔api, наружу не ходит).
- [ ] **Step 5:** `infra/Caddyfile` — `api.smart-square.ru { encode zstd gzip; reverse_proxy api:3000; log }`; ACME на email владельца; HTTP→HTTPS автоматически. HSTS отдаёт API (`Strict-Transport-Security: max-age=31536000; includeSubDomains`), в Caddyfile заголовок не задаётся — проверено 2026-12-28.
- [ ] **Step 6:** `infra/deploy.sh` — `flock -n /opt/ssq/deploy.lock`; аргумент из `$SSH_ORIGINAL_COMMAND`, валидация `^[0-9a-f]{7,40}$`, пустой — `last-good-tag`; `docker login ghcr.io` токеном из `/opt/ssq/ghcr.token` (или `GITHUB_TOKEN` из env CI); `API_IMAGE=ghcr.io/<owner>/ssq-platform-api:$TAG docker compose -f compose.prod.yml --env-file .env pull api && up -d --remove-orphans`; ожидание healthcheck до 120 с; при провале — предыдущий тег и `up -d`; `docker image prune -a --filter until=336h`; запись `last-good-tag`.
- [ ] **Step 7:** `infra/backup.sh` — `pg_dump -Fc` из контейнера `postgres` в `/var/backups/ssq/ssq-$(date +%F).dump`, ротация 14 дней, `rclone copy` в `s3:beget-ssq/backups/`; systemd-таймер 03:30 UTC.
- [ ] **Step 8:** пример переменных окружения — добавить `NODE_ENV=production`, `DOCS_ENABLED=false`, `POSTGRES_USER`, `POSTGRES_DB`, `POSTGRES_PASSWORD`, `DATABASE_URL=postgres://ssq:<пароль>@postgres:5432/ssq` (хост — имя сервиса), `SEED_PASSWORD`, `APP_ORIGIN=https://admin.smart-square.ru`, `API_IMAGE`; значения пустые.

### Task 4: Код — флаг документации и блокировка миграций

**Files:**
- Modify: `apps/api/src/platform/config.ts` (поле `docsEnabled`, дефолт `NODE_ENV !== 'production'`), `apps/api/src/platform/http.ts:30-39` (регистрация `swagger` и `swagger-ui` под флагом), `apps/api/src/platform/migrate.ts` (advisory lock), `apps/api/test/helpers/db.ts:36-44` (`testConfig` — новое поле), `apps/api/test/helpers/db.ts` (если тесты миграций)
- Create: `apps/api/test/docs.gate.test.ts`, `apps/api/test/migrate.lock.test.ts`

**Interfaces:**
- Produces: `/docs` и `/docs/json` = `404` при `docsEnabled=false`; два параллельных `runMigrations` применяют каждый файл один раз.

- [ ] **Step 1:** Тест `docs.gate.test.ts`: `docsEnabled=false` → `GET /docs` 404; `true` → 200. Тест падает.
- [ ] **Step 2:** `config.ts` (`DOCS_ENABLED` → `docsEnabled`, дефолт по `NODE_ENV`), `http.ts` — оба плагина под флагом; `testConfig` дополнить. Тест зелёный; `npm test -w apps/api`.
- [ ] **Step 3:** Проверка, что при выключенном флаге не остаётся открытого маршрута схемы: `GET /docs/json` и `GET /documentation/json` → 404.
- [ ] **Step 4:** Тест `migrate.lock.test.ts`: два `runMigrations` параллельно на одной базе → второй ждёт, оба возвращают корректный список, дублей в `platform.schema_migrations` нет. Тест падает.
- [ ] **Step 5:** `migrate.ts` — `select pg_advisory_lock(hashtext('ssq:migrations'))` вокруг всего прогона, `pg_advisory_unlock` в `finally`; тест зелёный.

### Task 5: CI — сборка и деплой

**Files:**
- Create: workflow `deploy` репозитория контура ([.github/workflows/deploy.yml](../../../.github/workflows/deploy.yml))
- Modify: workflow `ci` репозитория контура — не дублировать проверки: деплой только после зелёного `ci`

**Interfaces:**
- Consumes: `DEPLOY_SSH_KEY`, `DEPLOY_KNOWN_HOSTS` (GitHub Secrets), `GITHUB_TOKEN` с правом `packages: write`.
- Produces: `workflow_run` деплоя после `ci` на `main`; вывод — тег выката.

- [ ] **Step 1:** Job `build`: `docker/build-push-action` из `apps/api/Dockerfile`, теги `:<sha>` и `:latest`, push в `ghcr.io/<owner>/ssq-platform-api`; `permissions: packages: write`, `contents: read`.
- [ ] **Step 2:** Job `deploy` (needs `build`, environment `production`): `known_hosts` из Secret, `ssh -i key deploy@31.128.47.93 <sha>` — forced command выполняет `deploy.sh`; ключ только для этого репозитория.
- [ ] **Step 3:** Проверка после деплоя: `curl -fsS https://api.smart-square.ru/healthz` → `200`; иначе джоб падает и печатает `docker compose logs --tail=100 api`.

### Task 6: Bootstrap-выкат

**Files:** сервер `/opt/ssq/.env`.

- [ ] **Step 1:** Владелец задаёт в `/opt/ssq/.env` (`sudo`, 640 root:deploy): `NODE_ENV=production`, `DOCS_ENABLED=false`, `POSTGRES_USER=ssq`, `POSTGRES_DB=ssq`, `POSTGRES_PASSWORD` (32 случайных символа), `DATABASE_URL=postgres://ssq:<тот же пароль>@postgres:5432/ssq`, `JWT_SECRET` (64), `SITE_KEY` (32), `SEED_PASSWORD` (≥8), `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`, `APP_ORIGIN`, `API_IMAGE`. Значения — в чат и в git не попадают.
- [ ] **Step 2:** `sudo -u deploy` не имеет прав писать в `/opt/ssq`; подготовка тома и первый `deploy.sh <sha>` — под `sudo docker compose ... up -d postgres` → ждём `healthy`, затем `sudo /opt/ssq/bin/deploy <sha>`.
- [ ] **Step 3:** Проверки: `https://api.smart-square.ru/healthz` 200; `/docs` и `/docs/json` 404; `ss -lntp` — снаружи только 22/80/443; `docker compose ps` — три сервиса `healthy`/`running`; в логах API — `migrations applied: …`.
- [ ] **Step 4:** Сид: `sudo docker compose -f /opt/ssq/compose.prod.yml exec -e SEED_PASSWORD='<из env>' api node dist/seed/index.js --force`; негативный сценарий отдельно: без `--force` при `NODE_ENV=production` → отказ, код 1.
- [ ] **Step 5:** `systemctl reboot`; после загрузки `docker compose ps` — все три сервиса поднялись, `/healthz` 200, `free -h` — swap не занят.

### Task 7: Бэкап и восстановление

- [ ] **Step 1:** `systemctl enable --now ssq-backup.timer`; ручной прогон `backup.sh`, в `/var/backups/ssq` появился dump.
- [ ] **Step 2:** `pg_restore --list` на дампе; восстановление в контейнер `postgres-test` (порт не публикуется) — таблицы на месте.
- [ ] **Step 3:** Offsite: rclone-remote `s3:beget-ssq` с ключами Beget S3 (только в `/root/.config/rclone/rclone.conf`, 600); проверка `rclone ls s3:beget-ssq/backups/`. **Отложено до конца разработки** (решение владельца 2026-12-29) — долг 1 в [ADR-017](../../adr/platform/adr017-vps-docker-deploy.md); там же endpoint, регион и порядок возобновления.

### Task 8: Переключение формы сайта

**Files:** Vercel env (владелец или `vercel` CLI), при необходимости — [ssq-site/www/api/contact.js](../../../ssq-site/www/api/contact.js) (без изменений логики).

- [ ] **Step 1:** Vercel (Production): `SSQ_API_URL=https://api.smart-square.ru`, `SITE_KEY` = значение из `/opt/ssq/.env`; redeploy.
- [ ] **Step 2:** Сквозной сценарий: отправка формы на `smart-square.ru` → `201`; заявка в БД; уведомление в Telegram; повторная отправка без согласия ПДн → `400`, в БД ничего не появилось.
- [ ] **Step 3:** Проверка резерва: временно `SSQ_API_URL` указывает на несуществующий хост → ответ формы успешен, сообщение в Telegram пришло (поведение [ADR-016](../../adr/site/adr016-site-form-proxy-to-api.md)); вернуть значение.

### Task 9: Документация и память

**Files:**
- Modify: [ADR-017](../../adr/platform/adr017-vps-docker-deploy.md) (статус → Accepted), [docs/adr/platform/README.md](../../adr/platform/README.md), [docs/platform/plans/README.md](README.md), [spec001-platform-design.md](../specs/spec001-platform-design.md) (п. 11 — пометить superseded: Caddy вместо nginx, домен `smart-square.ru`; п. 12.6 — закрыт), [ADR-015](../../adr/platform/adr015-two-repos-three-deploys.md) (npm workspaces вместо pnpm), [ADR-014](../../adr/platform/adr014-operational-monolith.md) (зафиксировать известное расхождение: воркер outbox живёт в процессе API, отдельный процесс — не сделано), [docs/common/memory.md](../../common/memory.md), README репозитория контура (как выкатить, откатить, восстановить)
- Create: запись в [docs/common/memory.md](../../common/memory.md)

- [ ] **Step 1:** ADR-017 — статус Accepted; указатель в [docs/adr/platform/README.md](../../adr/platform/README.md).
- [ ] **Step 2:** Проектный документ — п. 11 с пометкой superseded и ссылкой на ADR-017; п. 12.6 закрыт.
- [ ] **Step 3:** ADR-015 — npm workspaces (лок и CI уже на npm); ADR-014 — расхождение по воркеру как известный долг.
- [ ] **Step 4:** README репозитория `ssq-platform` — «Выкат», «Откат», «Бэкап/восстановление».
- [ ] **Step 5:** [docs/common/memory.md](../../common/memory.md) — запись от 2026-12-28; гейт `node .claude/helpers/md-link-check.cjs <файл>` на каждый правленый md.

### Task 10: Приёмка

- [ ] **Step 1:** TLS: `curl -vI https://api.smart-square.ru/healthz` — валидный сертификат Let's Encrypt, `Strict-Transport-Security` в ответе; HTTP редиректит на HTTPS.
- [ ] **Step 2:** Безопасность: `/docs` 404; `ssh root@31.128.47.93` → `Permission denied`; ufw активен; в `docker history` образа нет секретов; `postgres` не слушает публичный интерфейс.
- [ ] **Step 3:** Отказоустойчивость: `docker stop api` → Caddy отдаёт 502, форма сайта уходит в Telegram; `docker start api` → `/healthz` 200.
- [ ] **Step 4:** Откат: `deploy.sh <предыдущий sha>` → `/healthz` 200, `last-good-tag` обновился; схема БД не откатывается — это ожидаемо (expand/contract, см. ADR-017).
- [ ] **Step 5:** Память: `free -h` и `docker stats --no-stream` под нагрузкой (одна заявка + `pg_dump`) — OOM нет, swap занят не более 0.
- [ ] **Step 6:** Отчёт владельцу: вывод проверок, список файлов, что осталось за рамками (кабинет, MinIO, PDF, отдельный процесс воркера).

## Self-review

- Пункт спеки 12.6 закрыт ADR-017; кабинет и ЛК осознанно вне плана — ADR-015 требует трёх независимых деплоев.
- Нет задачи «настроить мониторинг»: на 2 ГиБ Prometheus не ставим; минимум — healthcheck Caddy, fail2ban, journald. Внешний аптайм-чек — решение владельца на Task 10.
- Сид в production проверяется негативным сценарием (`--force` обязателен), а не предполагается.
- Пути сборки (`dist/src` vs `dist`), `.sql` в образе, healthcheck без curl и права env-файла проверены по коду и по образу — это те места, где план ломался до ревью.
- Ссылки активные, относительные от файла; после правок гоняется `md-link-check.cjs`.
