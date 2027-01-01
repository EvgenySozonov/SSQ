# Кодовые проблемы (актуальные)

> Снапшот карты (2026-12-17); хостинг и CI актуализированы 2027-01-01 (Vercel — ADR-012); Astro-версия (2026-10-27) — в git-истории файла.
> Закрытые там security-находки CGI (XFF-резолв, Origin-гейт, лимиты длины)
> перенеслись в текущий [`ssq-site/www/api/contact.js`](../../ssq-site/www/api/contact.js) и считаются действующими
> ([ADR-004](../../docs/adr/site/adr004-form-cgi-security.md); Superseded → [ADR-012](../../docs/adr/site/adr012-vercel-hosting.md)).

## Открытые проблемы

**Плейсхолдер-контакты на прод-страницах (`ssq-site/www/`):**
- Issue: телефон `+7 (915) 123-45-67`, email и часы «Пн–Сб, 9:00–20:00» в HTML — явно тестовые значения; контактные данные дублируются в хедерах/футерах/aside контактов всех затронутых страниц.
- Files: [`ssq-site/www/contacts/index.html`](../../ssq-site/www/contacts/index.html), хедеры/футеры остальных страниц `ssq-site/www/**/index.html`
- Impact: публикация с фейковым телефоном = реальные заявки уходят «в никуда»; правки контактов — синхронно во всех страницах (lint-parity ловит паритет разметки, но не правдивость данных).
- Fix approach: заменить значения перед выкатом; проверка «не-плейсхолдер» — в гейтах выката ([docs/common/security-checklist.md](../../docs/common/security-checklist.md), скилл ssq-deploy-vercel).

**Нет оформленной 404-страницы:**
- Issue: отсутствует `ssq-site/www/404.html` (Vercel отдаёт дефолтную страницу)
- Impact: несуществующий URL отдаёт серверную 404 без стиля; долг приёмки 2026-10-18.
- Fix approach: страница в общем стиле; маршрут — Phase 3 ([.planning/ROADMAP.md](../ROADMAP.md)).

**CI покрывает не всё:**
- Problem: GitHub Actions ([`.github/workflows/ci-site.yml`](../../.github/workflows/ci-site.yml)) гоняет тесты формы ([`ssq-site/tests/contact.test.cjs`](../../ssq-site/tests/contact.test.cjs)) и проверку ссылок в изменённых md; линтеры Design OS, аудит страниц (`page-audit.cjs`) и ссылки внутри `.planning/**`/`.trail/**` в CI не входят.
- Blocks: автоматическое подтверждение регрессий вёрстки и токенов.
- Priority: средняя (один владелец, выкаты редкие).

**Дублирование example/ и ssq-site/www/:**
- Issue: референс-визитка [`ssq-site/example/index.html`](../../ssq-site/example/index.html) дублирует контент/контакты `ssq-site/www/`; правки в одном легко разъезжаются со вторым.
- Fix approach: `example/` — read-only референс; не деплоится; удаления не требуется.

## Слабые места (Fragile areas)

**Тонкая связка form UI ↔ функция `/api/contact`:**
- Files: инлайн-скрипт в [ssq-site/www/contacts/index.html](../../ssq-site/www/contacts/index.html), [ssq-site/www/api/contact.js](../../ssq-site/www/api/contact.js)
- Why fragile: honeypot-поле `website`, нормализация телефона двойная (клиент + сервер, истина — сервер), тексты ошибок дублируются; payload руками через JSON.
- Safe modification: контракт — скилл [ssq-form-cgi](../../.claude/skills/ssq-form-cgi/SKILL.md); после правок — чек-лист «Форма» из [docs/common/qa.md](../../docs/common/qa.md).

**Доставка без очереди и счётчики в памяти инстанса:**
- Why fragile: отказ контура и Telegram одновременно → 502 без retry/очереди, заявка теряется для клиента; rate-limit живёт в памяти инстанса функции ([`contact.js:36`](../../ssq-site/www/api/contact.js)) — при нескольких инстансах лимит мягчает. Тесты функции есть ([`ssq-site/tests/contact.test.cjs`](../../ssq-site/tests/contact.test.cjs), CI), но они мокают fetch, а не сеть.
- Safe modification: не менять контракт обработки без явного решения; правила безопасности — [ADR-004](../../docs/adr/site/adr004-form-cgi-security.md), доставка — [ADR-016](../../docs/adr/site/adr016-site-form-proxy-to-api.md).

**Правки хедера/контактов во все страницы:**
- Why fragile: хедер/футер скопированы в 16 файлов; забытая страница уходит lint-parity только при расхождении разметки — смысловые расхождения (например, чужой телефон) автоматические гейты не ловят.
- Safe modification: правка контактов = правка всех затронутых страниц + `grep -rc` сверки (см. [README.md](../../README.md) — карта URL↔файл).
