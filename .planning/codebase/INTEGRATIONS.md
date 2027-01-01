# External Integrations

> Снапшот карты (2026-12-17); хостинг и деплой актуализированы 2027-01-01 (Vercel, ADR-012); Astro-версия (2026-10-27) — в git-истории файла.

## APIs & External Services

**Telegram Bot API (единственная внешняя интеграция):**
- Назначение: доставка заявок с `/contacts/` в чат компании
- Реализация: [ssq-site/www/api/contact.js](../../ssq-site/www/api/contact.js) — функция Vercel: заявка уходит в
  `POST /v1/leads` контура (заголовок `X-Site-Key`, таймаут 5 с), при отказе — в
  Telegram Bot API `sendMessage` резервным каналом ([ADR-016](../../docs/adr/site/adr016-site-form-proxy-to-api.md))
- Auth: Vercel Environment Variables — `SSQ_API_URL`, `SITE_KEY` (контур),
  `TELEGRAM_BOT_TOKEN` + `TELEGRAM_CHAT_ID` (резерв); без `SSQ_API_URL` функция
  работает только через Telegram (поведение [ADR-013](../../docs/adr/site/adr013-form-vercel-function-telegram.md))
- Сценарий: POST `/api/contact` (JSON) → honeypot → rate-limit → валидация
  (name ≤ 100, phone → `7XXXXXXXXXX`, comment ≤ 1000, `agree`) → `/v1/leads` → при
  ошибке Telegram. Honeypot заполнен → маскированный 200 `{ok:true}` без доставки; лимит/валидация →
  400 `{ok:false, error}`; чужой Origin → 403; оба канала отказали → 502 `{ok:false}` ([ADR-004](../../docs/adr/site/adr004-form-cgi-security.md), [skill ssq-form-cgi](../../.claude/skills/ssq-form-cgi/SKILL.md))

Клиент: инлайн-скрипт в [ssq-site/www/contacts/index.html](../../ssq-site/www/contacts/index.html) — `fetch(data-endpoint)`.

## Data Storage

- Баз данных нет; активных data-файлов нет — контакты и endpoint inline в HTML.
- File storage: статика отдаётся Vercel из `ssq-site/www/` (Root Directory проекта — `www`); rate-limit живёт в памяти инстанса функции ([`contact.js:36`](../../ssq-site/www/api/contact.js), `new Map()`, окно 10 мин, 5 попыток) — при нескольких инстансах лимит мягчает.

## Authentication & Identity

- Сайт публичный, без аутентификации; функция аутентифицируется в контуре ключом `SITE_KEY` (заголовок `X-Site-Key`), Telegram — токеном бота из env Vercel.

## Monitoring & Observability

- Логи функций Vercel (stdout/stderr инстанса) и логи контура; специальных метрик нет.

## CI/CD & Deployment

- CI — GitHub Actions: [`.github/workflows/ci-site.yml`](../../.github/workflows/ci-site.yml) (линтеры и [`ssq-site/tests/contact.test.cjs`](../../ssq-site/tests/contact.test.cjs)), `ci-platform.yml`, `deploy.yml`.
- Прод — Vercel по Git-connect: пуш в `main` = деплой, отдельного шага выката нет; откат — промоут предыдущего деплоя в панели Vercel ([ADR-012](../../docs/adr/site/adr012-vercel-hosting.md)). Скилл [ssq-deploy-vercel](../../.claude/skills/ssq-deploy-vercel/SKILL.md); сборки нет — содержимое `ssq-site/www/` и есть прод.

## Environment Configuration

**Required env vars** (Vercel → Project → Environment Variables):
- `SSQ_API_URL` — адрес контура для `POST /v1/leads` (без него функция работает только через Telegram)
- `SITE_KEY` — ключ сайта для контура (заголовок `X-Site-Key`)
- `TELEGRAM_BOT_TOKEN` — токен бота (резервный канал)
- `TELEGRAM_CHAT_ID` — целевой чат заявок
- `TELEGRAM_API_BASE` (опционально) — переопределение адреса Telegram API
- Имена переменных продублированы в [`.env.example`](../../.env.example), значения — только в панели Vercel

**Secrets location:**
- Прод: Environment Variables проекта Vercel ([ADR-013](../../docs/adr/site/adr013-form-vercel-function-telegram.md))
- Локально: env-переменные сессии (файлов `.env` в репо нет — только шаблон [`.env.example`](../../.env.example))

## Webhooks & Callbacks

**Incoming:** `POST /api/contact` — функция Vercel
([ssq-site/www/api/contact.js](../../ssq-site/www/api/contact.js), [ADR-013](../../docs/adr/site/adr013-form-vercel-function-telegram.md));
CGI на Beget снят ([ADR-012](../../docs/adr/site/adr012-vercel-hosting.md))
**Outgoing:** `POST /v1/leads` контура (основной канал, заголовок `X-Site-Key`) и Telegram Bot API `sendMessage` (резерв)
