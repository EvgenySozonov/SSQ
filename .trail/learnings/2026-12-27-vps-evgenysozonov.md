---
title: "Выкат контура на VPS: что ломается в этой сборке и как это ловить"
author: EvgenySozonov
date: 2026-12-27
branch: main
cost: { minutes: 62, tokens: 2556101 }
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
---

## Decided

- Прод-стек: Caddy 2 + api + postgres:18 в Docker Compose на VPS Beget (РФ, 2 vCPU/1.9 ГиБ + swap 2 ГиБ). nginx+certbot из спеки заменены Caddy (авто-TLS без cron), решение в ADR-017.
- Деплой — SSH-ключ CI с forced command `/opt/ssq/bin/deploy` (+restrict, no-pty): аргумент — тег `^[0-9a-f]{7,40}$`, пустой — последний удачный. Шелла у ключа нет: `ssh deploy@host 'rm -rf /'` отклоняется как невалидный тег.
- Миграции применяются под `pg_advisory_xact_lock` в одной транзакции — параллельный старт API и сида больше не создаёт дублей.

## Tried and ruled out

- Запуск API из `dist/server.js` — неверно: у `apps/api/tsconfig.json` `rootDir: "."` и в `include` есть `test`, поэтому tsc кладёт `dist/src/server.js`. Для образа нужен отдельный `tsconfig.build.json` с `rootDir: "src"`.
- Healthcheck через `wget`/`curl` — в `node:24-bookworm-slim` их нет (проверено прогоном образа). Работает `node -e "fetch(...)"`.
- Бэкап через `docker compose exec` — падает даже на `exec` из-за обязательного `${API_IMAGE}` в compose. Переведён на `docker exec ssq-postgres-1` (имя фиксировано `name: ssq`).
- Сборка тестов внутри `docker build` — невозможна: все тесты API поднимают Testcontainers, демона в build-стадии нет.

## Watch out

- `PasswordAuthentication` в `/etc/ssh/sshd_config.d/`: побеждает файл, который сортируется раньше (`50-cloud-init.conf` перебивает `99-*.conf`). Свой drop-in называть `00-*`, проверять `sshd -T`.
- fail2ban банит IP на все порты, не только 22: серия неудачных авторизаций из CI выключает раннер на час. Ключ деплоя должен работать с первого раза.
- Права: compose читает env-файл под пользователем `deploy` → `640 root:deploy`; `/var/lock` недоступен деплою (`0775 root:root`) → lock-файл держать в `/opt/ssq`.
- `api` нельзя держать только в `internal`-сети: Caddy не отрезолвит `api:3000`, а egress режется воркеру Telegram. `internal` — только у postgres.
- Регистратор: правка DNS могла «не дойти» — SOA serial у авторитативных NS показывает, применилась ли зона; запись легко уезжает на apex (`@`) вместо поддомена, и тогда половина посетителей сайта попадает на VPS.

In the code: ssq-platform/apps/api/{Dockerfile,tsconfig.build.json}, apps/api/src/platform/{config,http,migrate}.ts, infra/{compose.prod.yml,Caddyfile,deploy.sh,backup.sh}, .github/workflows/deploy.yml; доки — SSQ-site/docs/adr/platform/ADR-017-vps-docker-deploy.md, docs/platform/plans/2026-12-28-vps-rollout.md. Проверки: `npm run check` (44 теста), `docker compose config`, smoke-run образа, `sshd -T`, `dig @ns1.reg.ru … SOA`, `pg_restore --list`.
