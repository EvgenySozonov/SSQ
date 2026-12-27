---
title: "Выкат контура на VPS: что ломается в этой сборке и как это ловить"
author: EvgenySozonov
date: 2026-12-27
branch: main
cost: { minutes: 70, tokens: 2790039 }
id: l-99176725
scope: repo
status: active
src: agent
touches:
  - docs/adr/platform/ADR-014-operational-monolith.md
  - docs/adr/platform/ADR-015-two-repos-three-deploys.md
  - docs/adr/platform/ADR-017-vps-docker-deploy.md
  - docs/adr/platform/README.md
  - docs/common/memory.md
  - docs/platform/plans/2026-12-28-vps-rollout.md
  - docs/platform/plans/README.md
  - docs/platform/specs/2026-12-25-platform-design.md
  - ".superpowers/sdd/2026-12-28-vps-rollout/progress.md"
  - www/api/contact.js
---

## Decided
- Прод-стек: Caddy 2 + api + postgres:18 в Docker Compose на VPS Beget (РФ, 2 vCPU/1.9 ГиБ + swap 2 ГиБ). nginx+certbot из спеки заменены Caddy (авто-TLS без cron), решение в ADR-017.
- Деплой — SSH-ключ CI с forced command `/opt/ssq/bin/deploy` (+restrict, no-pty): аргумент — тег `^[0-9a-f]{7,40}$`, пустой — последний удачный. Шелла у ключа нет: `ssh deploy@host 'rm -rf /'` отклоняется как невалидный тег.
- Миграции применяются под `pg_advisory_xact_lock` в одной транзакции — параллельный старт API и сида больше не создаёт дублей.
- Для `docker pull` из приватного GHCR нужен **классический** PAT со scope `read:packages`; `repo` не потребовался. Fine-grained PAT для GHCR не годится — в модели нет разрешения `packages`, `docker login` вернёт 403.
- Токен лежит в `/opt/ssq/ghcr.token` с правами **600 deploy:deploy**, а не root: `deploy.sh` выполняется под `deploy` и читает файл перенаправлением stdin.
- `www/api/contact.js` получает адрес контура из env, а не из кода: `vercel env add SSQ_API_URL production --value https://api.smart-square.ru` и `SITE_KEY` (оба помечаются `sensitive`, обратно прочитать нельзя, только перезаписать).
- Новые переменные применяются к рабочему домену через `vercel redeploy <prod-url> --non-interactive` — пересборка того же коммита с актуальным env; флага `--yes` у redeploy нет.
- Проект сайта: `ssq-site-www` (команда `cool-team22`), production-алиас `www.smart-square.ru`; привязка — `vercel link --project ssq-site-www --yes` (создаёт `.vercel/` и `.env.local`, оба в `.gitignore`).

## Tried and ruled out
- Запуск API из `dist/server.js` — неверно: у `apps/api/tsconfig.json` `rootDir: "."` и в `include` есть `test`, поэтому tsc кладёт `dist/src/server.js`. Для образа нужен отдельный `tsconfig.build.json` с `rootDir: "src"`.
- Healthcheck через `wget`/`curl` — в `node:24-bookworm-slim` их нет (проверено прогоном образа). Работает `node -e "fetch(...)"`.
- Бэкап через `docker compose exec` — падает даже на `exec` из-за обязательного `${API_IMAGE}` в compose. Переведён на `docker exec ssq-postgres-1` (имя фиксировано `name: ssq`).
- Сборка тестов внутри `docker build` — невозможна: все тесты API поднимают Testcontainers, демона в build-стадии нет.
- `auth_keys`-ключ CI с токеном в аргументе/переменной, набранной в шелле: `"$ghp_…"` — это переменная, оболочка подставляет пустоту. Класть токен только через `pbpaste | ssh … 'install -m 600 /dev/stdin …'` или через интерактивный `read -s`.
- `printf … | vercel env add NAME production` — в неинтерактивном режиме печатает справку и ничего не добавляет: значение только через `--value`.
- `vercel link --yes` без `--project` — риск создать новый проект вместо привязки к существующему.

## Watch out
- `PasswordAuthentication` в `/etc/ssh/sshd_config.d/`: побеждает файл, который сортируется раньше (`50-cloud-init.conf` перебивает `99-*.conf`). Свой drop-in называть `00-*`, проверять `sshd -T`.
- fail2ban банит IP на все порты, не только 22: серия неудачных авторизаций из CI выключает раннер на час. Ключ деплоя должен работать с первого раза.
- Права: compose читает env-файл под пользователем `deploy` → `640 root:deploy`; `/var/lock` недоступен деплою (`0775 root:root`) → lock-файл держать в `/opt/ssq`.
- `api` нельзя держать только в `internal`-сети: Caddy не отрезолвит `api:3000`, а egress режется воркеру Telegram. `internal` — только у postgres.
- Регистратор: правка DNS могла «не дойти» — SOA serial у авторитативных NS показывает, применилась ли зона; запись легко уезжает на apex (`@`) вместо поддомена, и тогда половина посетителей сайта попадает на VPS.

In the code: ssq-platform/apps/api/{Dockerfile,tsconfig.build.json}, apps/api/src/platform/{config,http,migrate}.ts, infra/{compose.prod.yml,Caddyfile,deploy.sh,backup.sh}, .github/workflows/deploy.yml; доки — SSQ-site/docs/adr/platform/ADR-017-vps-docker-deploy.md, docs/platform/plans/2026-12-28-vps-rollout.md. Проверки: `npm run check` (44 теста), `docker compose config`, smoke-run образа, `sshd -T`, `dig @ns1.reg.ru … SOA`, `pg_restore --list`.
- Порядок в `deploy.sh` (`pull` → `up -d` → healthcheck) даёт бесплатный отказ: деплой несуществующего тега падает на pull, работающий стек и `last-good-tag` не меняются. Не переставлять проверку здоровья раньше pull.
- Токен с `repo`-scope открывает все приватные репозитории аккаунта — не добавлять «на всякий случай».

In the code: ssq-platform/infra/deploy.sh (TOKEN_FILE, docker login --password-stdin, pull → up -d), /opt/ssq/ghcr.token.
- Резервный канал (ADR-016) проверяется на живом: остановить контейнер API, отправить форму, получить `200`, затем убедиться, что строки в `leads.leads` **нет** (ушла только в Telegram), поднять контейнер и проверить `/healthz`.
- Rate-limit в `contact.js` живёт в памяти инстанса Vercel — серия тестовых отправок подряд может вернуть `429`, это не поломка контура.

In the code: SSQ-site/www/api/contact.js (ALLOWED_ORIGINS, SSQ_API_URL/SITE_KEY, sendToApi), Vercel project ssq-site-www.
