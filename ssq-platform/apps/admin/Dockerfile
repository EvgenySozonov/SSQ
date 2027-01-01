# Кабинет сотрудников: статика Vite + Caddy, который раздаёт SPA и проксирует /v1 в API.
# Контекст сборки — корень репозитория (нужны package-lock.json и tsconfig.base.json).
FROM node:24-bookworm-slim AS build
WORKDIR /app

COPY package.json package-lock.json ./
COPY apps/admin/package.json apps/admin/
COPY packages/ui/package.json packages/ui/
RUN npm ci --workspace apps/admin --workspace packages/ui --include-workspace-root

COPY tsconfig.base.json ./
COPY apps/admin apps/admin
COPY packages/ui packages/ui
RUN npm run build -w apps/admin

FROM caddy:2-alpine
COPY --from=build /app/apps/admin/dist /srv
COPY apps/admin/Caddyfile /etc/caddy/Caddyfile
