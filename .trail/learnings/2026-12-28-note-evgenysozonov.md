---
title: "Бэкап-таймер был включён, но падал молча из-за имени скрипта"
author: EvgenySozonov
date: 2026-12-28
branch: main
cost: { minutes: 7, tokens: 213753 }
id: l-94d6b8ff
scope: repo
status: active
src: agent
touches:
  - docs/adr/platform/ADR-017-vps-docker-deploy.md
  - docs/platform/plans/2026-12-28-vps-rollout.md
---

## Decided
На сервере контура бэкап-скрипт приведён к имени из репозитория контура: `/opt/ssq/bin/backup` → `backup.sh`. Юнит `ssq-backup.service` и репозиторий не менялись — источник правды `infra/backup.sh` + `infra/systemd/ssq-backup.service` (там `/opt/ssq/bin/backup.sh`).
Offsite-выгрузку дампов в S3 Beget решено не настраивать сейчас: владелец отложил до окончания разработки контура (2026-12-29). Пока копия только на диске VPS — это принятый риск, а не забытая задача. Долг остаётся открытым и зафиксирован в ADR-017 (долг 1) и в плане выката (Task 7, Step 3).

## Tried and ruled out
Править `ExecStart` под фактическое имя `backup` — отклонено: после следующей установки файлов из git (rsync сохраняет имена) сломалось бы снова.
Настроить сразу, когда S3 уже куплен, — отклонено владельцем: приоритет на разработку, бэкап на диске сервера считается достаточным на этом этапе.
Смена бакета под скрипт (сценарий «бакет называется иначе») — не понадобилась: вопрос отложен целиком, имя `beget-ssq` не проверялось.

## Watch out
`ssq-backup.timer` был enabled и «тикал», а `Type=oneshot` падал за долю секунды с `status=203/EXEC` — без алерта отсутствие ежедневных дампов незаметно. Проверять надо не `systemctl is-enabled`, а фактический файл в `/var/backups/ssq` (или `systemctl show -p Result ssq-backup.service`). Второй слой: rclone на сервере не установлен, поэтому offsite-копия не делается, а скрипт завершает работу с кодом 0 — успех юнита не означает, что бэкап ушёл за пределы сервера.

In the code: `/etc/systemd/system/ssq-backup.service:8`, `/opt/ssq/bin/backup.sh`, `/var/backups/ssq/`.
Пока `rclone` не установлен, `infra/backup.sh` пишет «offsite-копия не сделана» и завершается с кодом 0 — зелёный юнит не означает, что копия ушла с сервера. Потеря VPS = потеря базы и дампов одновременно.

In the code: docs/adr/platform/ADR-017-vps-docker-deploy.md (долг 1), docs/platform/plans/2026-12-28-vps-rollout.md (Task 7); на сервере /opt/ssq/bin/backup.sh (REMOTE=s3:beget-ssq/backups/), /root/.config/rclone/rclone.conf (600, пока отсутствует): endpoint https://s3.ru1.storage.beget.cloud, region ru1, provider Other, acl private, no_check_bucket = true; бакет создаётся только из панели Beget.
