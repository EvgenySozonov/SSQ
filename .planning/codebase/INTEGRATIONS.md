# External Integrations

> Снапшот карты (2026-12-17); Astro-версия (2026-10-27) — в git-истории файла.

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
- File storage: статика отдаётся Apache Beget из docroot (`www/`); rate-limit счётчики CGI — файлы в `/tmp` (fail-open, решение 2026-10-29).

## Authentication & Identity

- Сайт публичный, без аутентификации; Telegram-бот авторизуется секретом вне docroot.

## Monitoring & Observability

- stderr CGI / логи Apache Beget; специальных логов нет.

## CI/CD & Deployment

- CI нет. Деплой вручную: rsync `www/` по SSH на Beget (гейты/откат/секреты —
  скилл [ssq-deploy-beget](../../.claude/skills/ssq-deploy-beget/SKILL.md),
  [ADR-001](../../docs/adr/site/adr001-beget-hosting-rsync-deploy.md)); rollback обратным rsync
  из `~/releases/backup-<timestamp>/`. Выкатывать сборку не нужно — содержимое `www/` и есть прод.

## Environment Configuration

**Required env vars:**
- `TELEGRAM_BOT_TOKEN` — токен бота
- `TELEGRAM_CHAT_ID` — целевой чат заявок
- `SSQ_ENV_PATH` (опционально) — путь к файлу секретов на сервере
- `SSQ_FORM_ALLOWED_ORIGINS` (опционально) — Origin-гейт: дополнительные разрешённые origin для отладки

**Secrets location:**
- Локально: env-переменные сессии (файлов `.env` в репо нет — только шаблон [`.env.example`](../../.env.example))
- Сервер: `.env-ssq` вне docroot Beget, задаётся один раз вручную
- В публичный шаблон — только имена переменных, не значения ([.env.example](../../.env.example))

## Webhooks & Callbacks

**Incoming:** `POST /api/contact` — функция Vercel
([ssq-site/www/api/contact.js](../../ssq-site/www/api/contact.js), [ADR-013](../../docs/adr/site/adr013-form-vercel-function-telegram.md));
CGI на Beget снят ([ADR-012](../../docs/adr/site/adr012-vercel-hosting.md))
**Outgoing:** только Telegram Bot API sendMessage
