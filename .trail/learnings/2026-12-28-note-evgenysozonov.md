---
title: "Бэкап-таймер был включён, но падал молча из-за имени скрипта"
author: EvgenySozonov
date: 2026-12-28
branch: main
cost: { minutes: 6, tokens: 212309 }
id: l-94d6b8ff
scope: repo
status: active
src: agent
---

## Decided
На сервере контура бэкап-скрипт приведён к имени из репозитория контура: `/opt/ssq/bin/backup` → `backup.sh`. Юнит `ssq-backup.service` и репозиторий не менялись — источник правды `infra/backup.sh` + `infra/systemd/ssq-backup.service` (там `/opt/ssq/bin/backup.sh`).

## Tried and ruled out
Править `ExecStart` под фактическое имя `backup` — отклонено: после следующей установки файлов из git (rsync сохраняет имена) сломалось бы снова.

## Watch out
`ssq-backup.timer` был enabled и «тикал», а `Type=oneshot` падал за долю секунды с `status=203/EXEC` — без алерта отсутствие ежедневных дампов незаметно. Проверять надо не `systemctl is-enabled`, а фактический файл в `/var/backups/ssq` (или `systemctl show -p Result ssq-backup.service`). Второй слой: rclone на сервере не установлен, поэтому offsite-копия не делается, а скрипт завершает работу с кодом 0 — успех юнита не означает, что бэкап ушёл за пределы сервера.

In the code: `/etc/systemd/system/ssq-backup.service:8`, `/opt/ssq/bin/backup.sh`, `/var/backups/ssq/`.
