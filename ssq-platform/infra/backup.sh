#!/usr/bin/env bash
# Ежедневный бэкап PostgreSQL: дамп в /var/backups/ssq, ротация 14 дней, выгрузка в S3 Beget.
# Работает через docker exec по фиксированному имени контейнера (project name: ssq),
# без docker compose — иначе нужен API_IMAGE и весь compose-файл.
set -euo pipefail

PG_CONTAINER="${PG_CONTAINER:-ssq-postgres-1}"
OUT="${BACKUP_DIR:-/var/backups/ssq}"
REMOTE="${BACKUP_REMOTE:-s3:beget-ssq/backups/}"
# Минимальный запас свободного места на разделе с бэкапами, МБ: дамп текущей базы — десятки МБ,
# запас нужен на ротацию и на рост базы между проверками.
MIN_FREE_MB="${MIN_FREE_MB:-1024}"

log() { printf '%s backup: %s\n' "$(date -u +%FT%TZ)" "$*"; }

mkdir -p "$OUT"
chmod 700 "$OUT"

free_mb="$(df -Pm "$OUT" | awk 'NR==2 {print $4}')"
if [[ -z "$free_mb" || "$free_mb" -lt "$MIN_FREE_MB" ]]; then
  log "отказ — свободно ${free_mb:-?} МБ, нужно ${MIN_FREE_MB} МБ; бэкап не начат"
  exit 1
fi

exec 9>"$OUT/.backup.lock"
flock -n 9 || { log "отказ — уже идёт другой бэкап"; exit 75; }

file="$OUT/ssq-$(date -u +%F).dump"
tmp="$file.tmp"
trap 'rm -f "$tmp"' EXIT
docker exec "$PG_CONTAINER" pg_dump -U ssq -d ssq -Fc >"$tmp"
docker exec -i "$PG_CONTAINER" pg_restore --list <"$tmp" >/dev/null
mv "$tmp" "$file"
log "дамп готов: $file ($(du -h "$file" | cut -f1))"

find "$OUT" -name 'ssq-*.dump' -mtime +14 -delete

if command -v rclone >/dev/null 2>&1; then
  rclone copy "$file" "$REMOTE" --no-traverse
  log "выгружено в $REMOTE"
else
  log "rclone не установлен — offsite-копия не сделана"
fi
