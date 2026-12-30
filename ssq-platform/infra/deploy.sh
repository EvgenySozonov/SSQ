#!/usr/bin/env bash
# Деплой контура. Вызывается как forced command из authorized_keys:
#   ssh deploy@host <sha>    — выкатить тег
#   ssh deploy@host          — перезапустить последний удачный тег
set -euo pipefail

APP_DIR=/opt/ssq
COMPOSE="$APP_DIR/compose.prod.yml"
ENV_FILE="$APP_DIR/.env"
LOCK="$APP_DIR/deploy.lock"
LAST_GOOD="$APP_DIR/last-good-tag"
TOKEN_FILE="$APP_DIR/ghcr.token"
REGISTRY_IMAGE="${REGISTRY_IMAGE:-ghcr.io/evgenysozonov/ssq-platform-api}"
REGISTRY_IMAGE_ADMIN="${REGISTRY_IMAGE_ADMIN:-ghcr.io/evgenysozonov/ssq-platform-admin}"

log() { printf '%s deploy: %s\n' "$(date -u +%FT%TZ)" "$*"; }

requested="${SSH_ORIGINAL_COMMAND:-}"
requested="${requested%% *}"
if [[ -n "$requested" && ! "$requested" =~ ^[0-9a-f]{7,40}$ ]]; then
  log "отказ — недопустимый тег: $requested"
  exit 64
fi

exec 9>"$LOCK"
flock -n 9 || { log "отказ — уже идёт другой деплой"; exit 75; }

previous="$(cat "$LAST_GOOD" 2>/dev/null || true)"
tag="${requested:-$previous}"
[[ -n "$tag" ]] || { log "отказ — нет тега и нет last-good-tag"; exit 64; }

if [[ -r "$TOKEN_FILE" ]]; then
  docker login ghcr.io -u deploy --password-stdin <"$TOKEN_FILE" >/dev/null
fi

cd "$APP_DIR"
export API_IMAGE="$REGISTRY_IMAGE:$tag"
export ADMIN_IMAGE="$REGISTRY_IMAGE_ADMIN:$tag"

log "выкат $API_IMAGE и $ADMIN_IMAGE"
docker compose -f "$COMPOSE" --env-file "$ENV_FILE" pull api admin
docker compose -f "$COMPOSE" --env-file "$ENV_FILE" up -d --remove-orphans

# Caddyfile монтируется в контейнер файлом: замена файла на хосте меняет inode,
# и работающий Caddy продолжает видеть старую версию. Пересоздание читает актуальную.
docker compose -f "$COMPOSE" --env-file "$ENV_FILE" up -d --force-recreate caddy >/dev/null

health() {
  docker compose -f "$COMPOSE" --env-file "$ENV_FILE" exec -T api \
    node -e "fetch('http://127.0.0.1:3000/healthz').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))" \
    >/dev/null 2>&1
}

# Кабинет проверяется снаружи: TLS и проксирование /v1 делает общий Caddy.
admin_health() {
  curl -fsS -o /dev/null --max-time 5 https://admin.smart-square.ru/
}

ok=""
for _ in $(seq 1 24); do
  sleep 5
  if health && admin_health; then ok=1; break; fi
done

if [[ -z "$ok" ]]; then
  log "healthcheck не прошёл"
  docker compose -f "$COMPOSE" --env-file "$ENV_FILE" logs --tail=100 api admin || true
  if [[ -n "$previous" && "$previous" != "$tag" ]]; then
    log "откат на $previous"
    API_IMAGE="$REGISTRY_IMAGE:$previous" ADMIN_IMAGE="$REGISTRY_IMAGE_ADMIN:$previous" docker compose -f "$COMPOSE" --env-file "$ENV_FILE" up -d api admin || true
    rolled=""
    for _ in $(seq 1 12); do
      sleep 5
      if health && admin_health; then rolled=1; break; fi
    done
    if [[ -n "$rolled" ]]; then
      log "откат на $previous поднялся"
    else
      log "ВНИМАНИЕ: откат на $previous тоже не отвечает — нужен ручной разбор"
    fi
  fi
  exit 1
fi

printf '%s\n' "$tag" >"$LAST_GOOD"
docker image prune -a --filter "until=336h" -f >/dev/null
log "ok $tag"
