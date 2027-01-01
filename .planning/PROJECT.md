# Project: SSQ-site — студия «Умный квадрат» (электромонтаж и умный дом)

## Core Value

Многостраничный сайт компании-подрядчика по электромонтажу и умному дому, который продаёт премиальность работами и ценой (а не скидками) и доставляет заявки в контур (API) с резервом в Telegram: без заглушек и плейсхолдеров, с юридическим гейтом 152-ФЗ, готовый к выкату на Vercel.

**Метрика успешности (владелец, 2026-10-27; актуализирована под статический каркас 2026-12-16, хостинг — 2027-01-01):** «Готов к выкату» — 16 страниц карты (README, секция «Карта URL↔файл») открыты и связаны; форма лидов доставляет на проде: заявка уходит в `POST /v1/leads` контура, при отказе — в Telegram ([ADR-016](../docs/adr/site/adr016-site-form-proxy-to-api.md)); пять линтеров Design OS ([ADR-008](../docs/adr/site/adr008-quality-gates.md)) зелёные + ручные проверки [docs/common/qa.md](../docs/common/qa.md); деплой на Vercel прошёл, smoke-проверка формы ([ADR-012](../docs/adr/site/adr012-vercel-hosting.md)).

## Контекст

- Текущий каркас — статика: 16 HTML-страниц в `ssq-site/www/`, правка файла = правка сайта, сборки нет ([ADR-003](../docs/adr/site/adr003-static-website-no-build.md), карта — README секция «Карта URL↔файл»). Прежний Astro-каркас `site/` снят 2026-12-09; его реализация Phase 1 больше не является основой.
- Форма заявок — [`ssq-site/www/api/contact.js`](../ssq-site/www/api/contact.js): функция Vercel пересылает заявку в `POST /v1/leads` контура, резерв — Telegram ([ADR-013](../docs/adr/site/adr013-form-vercel-function-telegram.md), [ADR-016](../docs/adr/site/adr016-site-form-proxy-to-api.md)); Python CGI на Beget снят ([ADR-012](../docs/adr/site/adr012-vercel-hosting.md)), правила безопасности формы (rate-limit, Origin-гейт, лимиты длины) перенесены в функцию — [ADR-004](../docs/adr/site/adr004-form-cgi-security.md) (Superseded → ADR-012).
- Дизайн — тема AYOCIN: значения в DTCG-токенах Design OS, ssq-site/www/styles/tokens.css генерируется Style Dictionary ([ADR-005](../docs/adr/site/adr005-design-system-ayocin.md), [ADR-006](../docs/adr/site/adr006-design-os.md)).
- Владелец — соло; контент ведёт через git/HTML, CMS не нужна; Claude Code — исполнитель.

## Scope v1.0 «Первый релиз» (текущий)

- В объёме: 16 страниц карты (`/`, обзор услуг, 2 направления, 9 услуг, контакты, политика ПДн, портфолио noindex) + функция Vercel `/api/contact` → API контура (резерв Telegram) + Design OS-контуры (токены, линтеры) + деплой на Vercel.
- Будущие маршруты (цены, о компании, 404, блог, калькулятор) — ручное добавление HTML; до появления файла маршрут не считается существующим.
- Вне объёма v1 (YAGNI): React-инфраструктура, блог-контент, калькулятор, CRM-адаптер, личные кабинеты, мультиязычность, dark-mode-переключатель.

## Будущее (v1.1+, фазы остаются в ROADMAP.md)

- Калькулятор и фильтр портфолио — будущие фазы без React-инфраструктуры (DEC-react-deferred).
- Фото объектов (съёмка — действие владельца, 5–7 кадров), блог-контент — статьи-обоснования направлений.

## Requirements

Реестр: [.planning/REQUIREMENTS.md](REQUIREMENTS.md) (6 v1-требований из [docs/common/product.md](../docs/common/product.md)).

<decisions locked="owner">
- DEC-lines-contract (2026-10-27): контракт `lines.json` = `{ slug, title, tagline, order }`; `accentColor` отклонён. Исторический: контракта `lines.json` в текущем каркасе больше нет (Superseded [ADR-003], 2026-12-09).
- DEC-react-deferred (2026-10-27): React вне первого релиза; калькулятор/фильтр остаются в роадмапе как будущие фазы без React-инфраструктуры; действует.
</decisions>

### Ключевые решения, действующие по умолчанию

| Решение | Суть | Источник |
|---|---|---|
| Каркас | Статические HTML в `ssq-site/www/`, правка файла = правка сайта, без сборки; Astro снят | [ADR-003](../docs/adr/site/adr003-static-website-no-build.md) |
| Структура услуг | Направление → услуга как отдельные HTML-страницы; новое направление — по скиллу ssq-add-service-content | [.claude/skills/ssq-add-service-content/SKILL.md](../.claude/skills/ssq-add-service-content/SKILL.md) |
| Дизайн | AYOCIN; источники значений — DTCG `design-os/tokens/*.json`, `tokens.css` генерируется, руками не правится; канон — [docs/common/design-system/index.md](../docs/common/design-system/index.md) | [ADR-005](../docs/adr/site/adr005-design-system-ayocin.md), [ADR-006](../docs/adr/site/adr006-design-os.md) |
| Лиды | Форма → функция Vercel `/api/contact` → `POST /v1/leads` контура, резерв — Telegram Bot API; эндпоинт-адаптер под будущую CRM | [ADR-013](../docs/adr/site/adr013-form-vercel-function-telegram.md), [ADR-016](../docs/adr/site/adr016-site-form-proxy-to-api.md) |
| Хостинг | Vercel: прод из `main` (Git-connect), функция в `ssq-site/www/api/`; CI на GitHub Actions | [ADR-012](../docs/adr/site/adr012-vercel-hosting.md), [.github/workflows/](../.github/workflows/) |
| Качество | Пять линтеров Design OS + ручные проверки [docs/common/qa.md](../docs/common/qa.md) + Playwright MCP; claude-security:scan перед релизом (CONFIRMED блокирует выкат) | [ADR-008](../docs/adr/site/adr008-quality-gates.md) |
| Право | Политика ПДн + чекбокс согласия — обязательны до выката формы (152-ФЗ) | [docs/common/security-checklist.md](../docs/common/security-checklist.md) |
| Домены | smart-square.ru основной; smart-sq.ru — 301 | см. [docs/common/memory.md](../docs/common/memory.md) |
| Копирайтинг | Честный: ни одной неподтверждаемой цифры; цены без подтверждения — «по смете», никогда «0 ₽» | [docs/site/content/strategy.md](../docs/site/content/strategy.md) |

## Constraints (сводка; источники — [docs/adr/](../docs/adr/), [docs/common/qa.md](../docs/common/qa.md), [CLAUDE.md](../CLAUDE.md))

- Гейты итерации: пять линтеров Design OS (`cd design-os && npm run lint`) + мобильные ~400px без горизонтального скролла + `prefers-reduced-motion` + хедер/футер во всех страницах без расхождений.
- Секреты — только в Environment Variables Vercel (`SSQ_API_URL`, `SITE_KEY`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`); `.env` не попадает в git (только [`.env.example`](../.env.example)).
- Сгенерированное ([`ssq-site/www/styles/tokens.css`](../ssq-site/www/styles/tokens.css), Storybook-сборка, C4 JSON) — не править от руки; изменения токенов — через `npm run tokens:build && npm run tokens:deploy` + semver-бамп CHANGELOG.
- Докс = источник правды: архитектурные решения правят [docs/adr](../docs/adr/) синхронно с кодом и скиллами.
