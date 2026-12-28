---
title: "Бэкап-таймер был включён, но падал молча из-за имени скрипта"
author: EvgenySozonov
date: 2026-12-28
branch: main
cost: { minutes: 15, tokens: 394063 }
id: l-94d6b8ff
scope: repo
status: active
src: agent
touches:
  - docs/adr/platform/ADR-017-vps-docker-deploy.md
  - docs/platform/plans/2026-12-28-vps-rollout.md
  - docs/adr/site/ADR-002-form-cgi-python-telegram.md
  - docs/adr/site/ADR-016-site-form-proxy-to-api.md
  - docs/site/specs/ssq-site-stack-design.md
  - docs/platform/plans/2026-12-25-slice-1.md
---

## Decided
На сервере контура бэкап-скрипт приведён к имени из репозитория контура: `/opt/ssq/bin/backup` → `backup.sh`. Юнит `ssq-backup.service` и репозиторий не менялись — источник правды `infra/backup.sh` + `infra/systemd/ssq-backup.service` (там `/opt/ssq/bin/backup.sh`).
Offsite-выгрузку дампов в S3 Beget решено не настраивать сейчас: владелец отложил до окончания разработки контура (2026-12-29). Пока копия только на диске VPS — это принятый риск, а не забытая задача. Долг остаётся открытым и зафиксирован в ADR-017 (долг 1) и в плане выката (Task 7, Step 3).
Владелец выбрал полный объём разборки находок линк-чека отдельной задачей: битые ссылки, активные ссылки, правило для секретов в гейте, кросс-репо пути — все четыре категории сразу.
Гейт больше не считает файл-рефом: абсолютные пути (`/etc/fstab`, `/opt/ssq/...`), токены за пределами `--root` и имена секретов (`.env`, `.env-ssq`, `.env.example`) — ссылкой на секрет быть не может по ADR-007.

## Tried and ruled out
Править `ExecStart` под фактическое имя `backup` — отклонено: после следующей установки файлов из git (rsync сохраняет имена) сломалось бы снова.
Настроить сразу, когда S3 уже куплен, — отклонено владельцем: приоритет на разработку, бэкап на диске сервера считается достаточным на этом этапе.
Смена бакета под скрипт (сценарий «бакет называется иначе») — не понадобилась: вопрос отложен целиком, имя `beget-ssq` не проверялось.
Только битые ссылки (категория A) — отклонено: остальные находки всплыли бы при первой же правке тех файлов, пришлось бы возвращаться.
Оставить `.env`-упоминания шумом и не трогать гейт — отклонено: гейт подталкивал бы автора сделать ссылку на секрет, то есть в конфликт с ADR-007.
Делать кросс-репо токены активными ссылками — невозможно (файлы в другом репозитории); принят префикс `ssq-platform/` в тексте плана, без ссылок.

## Watch out
`ssq-backup.timer` был enabled и «тикал», а `Type=oneshot` падал за долю секунды с `status=203/EXEC` — без алерта отсутствие ежедневных дампов незаметно. Проверять надо не `systemctl is-enabled`, а фактический файл в `/var/backups/ssq` (или `systemctl show -p Result ssq-backup.service`). Второй слой: rclone на сервере не установлен, поэтому offsite-копия не делается, а скрипт завершает работу с кодом 0 — успех юнита не означает, что бэкап ушёл за пределы сервера.

In the code: `/etc/systemd/system/ssq-backup.service:8`, `/opt/ssq/bin/backup.sh`, `/var/backups/ssq/`.
Пока `rclone` не установлен, `infra/backup.sh` пишет «offsite-копия не сделана» и завершается с кодом 0 — зелёный юнит не означает, что копия ушла с сервера. Потеря VPS = потеря базы и дампов одновременно.

In the code: docs/adr/platform/ADR-017-vps-docker-deploy.md (долг 1), docs/platform/plans/2026-12-28-vps-rollout.md (Task 7); на сервере /opt/ssq/bin/backup.sh (REMOTE=s3:beget-ssq/backups/), /root/.config/rclone/rclone.conf (600, пока отсутствует): endpoint https://s3.ru1.storage.beget.cloud, region ru1, provider Other, acl private, no_check_bucket = true; бакет создаётся только из панели Beget.
CI проверяет только md из диффа, поэтому настоящие битые ссылки в нетронутых файлах не видны: полный прогон — вручную по всем файлам (`git ls-files -z '*.md' | xargs -0 node .claude/helpers/md-link-check.cjs --strict`). Упоминания `.env` видны только локально (файл есть на машине, в CI его нет) — локальная и CI-картина расходятся.

In the code: .claude/helpers/md-link-check.cjs (правило секретов, root-guard), .claude/helpers/md-link-check.test.cjs (9 тестов), docs/adr/site/ADR-002-form-cgi-python-telegram.md, .claude/skills/ssq-deploy-beget/SKILL.md, docs/site/specs/ssq-site-stack-design.md, docs/platform/plans/2026-12-25-slice-1.md.
