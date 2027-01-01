# Architecture — снапшот карты кодбейза

> Этот док — снапшот-обзор, **не конкурирующий источник истины**: текущая структура сайта,
> карта URL↔файл — [README.md](../../README.md) (секция «Карта URL↔файл»);
> архитектурные решения — [docs/adr](../../docs/adr/). Прошлый Astro-каркас снят 2026-12-09
> ([ADR-003](../../docs/adr/site/adr003-static-website-no-build.md)); описание Astro-версии этой карты
> — в git-истории файла (до коммита `fbfa67e`).

Обновлено: 2027-01-01 (хостинг Vercel — ADR-012, форма — функция Vercel; портфолио — честное пустое состояние).

## System Overview

Сайт — 16 HTML-страниц в `ssq-site/www/`, без сборки: правка файла = правка сайта
([ADR-003](../../docs/adr/site/adr003-static-website-no-build.md)). Единственный динамический контур —
функция Vercel [`api/contact.js`](../../ssq-site/www/api/contact.js) ([ADR-013](../../docs/adr/site/adr013-form-vercel-function-telegram.md),
[ADR-016](../../docs/adr/site/adr016-site-form-proxy-to-api.md)). Стили — Design OS: значения в DTCG
`design-os/tokens/*.json`, прод-CSS генерируется Style Dictionary ([ADR-006](../../docs/adr/site/adr006-design-os.md)).

- **Карта URL↔файл** — [README.md](../../README.md), секция «Карта URL↔файл» (16 страниц: `/`,
  обзор услуг, 2 направления, 9 услуг, контакты, политика ПДн, портфолио noindex).
- **Хедер/футер** скопированы в каждую страницу; паритет принуждает `lint-parity`
  (гейты Design OS, [ADR-008](../../docs/adr/site/adr008-quality-gates.md)).
- **Контактные данные** — inline в HTML (телефон, endpoint `data-endpoint`,
  `data-phone`/`data-phone-href` на форме); контракт — скилл
  [ssq-form-cgi](../../.claude/skills/ssq-form-cgi/SKILL.md).

## Слои

| Слой | Назначение | Где |
|---|---|---|
| Страницы | статические HTML, общие хедер/футер | `ssq-site/www/**/*.html` |
| Стили | utility-слой + AYOCIN-классы (`.card`, `.price-row`, `.field`, `.band-*`) | [`ssq-site/www/styles/app.css`](../../ssq-site/www/styles/app.css), подключает сгенерированные токены |
| Токены | источник — DTCG JSON; [`ssq-site/www/styles/tokens.css`](../../ssq-site/www/styles/tokens.css) генерируется, руками не править | `design-os/tokens/*.json` → Style Dictionary |
| Форма | прием POST, honeypot, rate-limit, пересылка заявки в контур, резерв — Telegram | [ssq-site/www/api/contact.js](../../ssq-site/www/api/contact.js) |
| Гейты | 5 линтеров Design OS + ручные проверки qa.md | `design-os/`, [docs/common/qa.md](../../docs/common/qa.md) |

## Data Flow (форма заявки)

1. `/contacts/` → статический HTML; форма: `data-endpoint="/api/contact"`,
   `data-phone`, `data-phone-href`; honeypot-поле `website`; инлайн-валидация
   (имя, телефон, согласие 152-ФЗ).
2. Функция Vercel `contact.js`: parse → honeypot (заполнен → маскированный 200 `{ok:true}`) →
   rate-limit по IP (в памяти инстанса, окно 10 мин / 5 попыток) → валидация (лимиты
   name ≤ 100, comment ≤ 1000, Origin-гейт) → `POST /v1/leads` контура (заголовок `X-Site-Key`,
   таймаут 5 с), при отказе — Telegram sendMessage резервом.
3. Ответы: 200 `{ok:true}` / 400 `{ok:false, error}` / 403 (чужой Origin) / 502 `{ok:false}` —
   тихой потери заявки нет; при сбое клиент показывает телефон напрямую.

Безопасность формы: Origin-гейт, XFF-резолв, лимиты длины — правила [ADR-004](../../docs/adr/site/adr004-form-cgi-security.md),
применённые в функции (ADR-004 Superseded → [ADR-012](../../docs/adr/site/adr012-vercel-hosting.md));
чеклист выката — [docs/common/security-checklist.md](../../docs/common/security-checklist.md).

## Constraints

- Прод — Vercel: статика + одна serverless-функция (Node), сборки нет ([ADR-012](../../docs/adr/site/adr012-vercel-hosting.md)).
- Секреты — Environment Variables Vercel (`SSQ_API_URL`, `SITE_KEY`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`); `.env` не в git.
- Node/npm — dev-only контур Design OS (`design-os/`) + раннер тестов функции (`ssq-site/tests/`).
- Правки токенов — через `npm run tokens:build && npm run tokens:deploy` + semver-бамп
  CHANGELOG ([ADR-006](../../docs/adr/site/adr006-design-os.md)); generated (`tokens.css`,
  Storybook-сборка, C4 JSON) руками не править.
- Все анимации уважают `prefers-reduced-motion`.

Смежные доки карты: [STACK.md](STACK.md), [STRUCTURE.md](STRUCTURE.md), [CONVENTIONS.md](CONVENTIONS.md),
[INTEGRATIONS.md](INTEGRATIONS.md), [TESTING.md](TESTING.md), [CONCERNS.md](CONCERNS.md);
C4-модель — [docs/architecture/site/c4/README.md](../../docs/architecture/site/c4/README.md).
