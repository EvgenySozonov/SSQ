# Кодовые проблемы (актуальные)

> Снапшот карты (2026-12-17); Astro-версия (2026-10-27) — в git-истории файла.
> Закрытые там security-находки CGI (XFF-резолв, Origin-гейт, лимиты длины, fail-open)
> перенеслись в текущий [`ssq-site/www/api/contact.js`](../../ssq-site/www/api/contact.js) и считаются действующими
> ([ADR-004](../../docs/adr/site/adr004-form-cgi-security.md)).

## Открытые проблемы

**Плейсхолдер-контакты на прод-страницах (`www/`):**
- Issue: телефон `+7 (915) 123-45-67`, email и часы «Пн–Сб, 9:00–20:00» в HTML — явно тестовые значения; контактные данные дублируются в хедерах/футерах/aside контактов всех затронутых страниц.
- Files: [`ssq-site/www/contacts/index.html`](../../ssq-site/www/contacts/index.html), хедеры/футеры остальных страниц `ssq-site/www/**/index.html`
- Impact: публикация с фейковым телефоном = реальные заявки уходят «в никуда»; правки контактов — синхронно во всех страницах (lint-parity ловит паритет разметки, но не правдивость данных).
- Fix approach: заменить значения перед выкатом; проверка «не-плейсхолдер» — в гейтах выката ([docs/common/security-checklist.md](../../docs/common/security-checklist.md), скилл ssq-deploy-beget).

**Нет оформленной 404-страницы:**
- Issue: отсутствует `ssq-site/www/404/index.html` (или эквивалент для Beget)
- Impact: несуществующий URL отдаёт серверную 404 без стиля; долг приёмки 2026-10-18.
- Fix approach: страница в общем стиле; маршрут — Phase 3 ([.planning/ROADMAP.md](../ROADMAP.md)).

**CI-конфигов нет:**
- Problem: регрессии ловятся ручными гейтами (5 линтеров Design OS + [docs/common/qa.md](../../docs/common/qa.md) + Playwright MCP); подтверждение после PR — руками.
- Blocks: автоматическое подтверждение регрессий.
- Priority: средняя (один владелец, выкаты редкие).

**Дублирование example/ и www/:**
- Issue: референс-визитка [`ssq-site/example/index.html`](../../ssq-site/example/index.html) дублирует контент/контакты `www/`; правки в одном легко разъезжаются со вторым.
- Fix approach: `example/` — read-only референс; не деплоится; удаления не требуется.

## Слабые места (Fragile areas)

**Тонкая связка form UI ↔ CGI-контракт:**
- Files: инлайн-скрипт в [ssq-site/www/contacts/index.html](../../ssq-site/www/contacts/index.html), [ssq-site/www/api/contact.js](../../ssq-site/www/api/contact.js)
- Why fragile: honeypot-поле `website`, нормализация телефона двойная (клиент + сервер, истина — сервер), тексты ошибок дублируются; payload руками через JSON.
- Safe modification: контракт — скилл [ssq-form-cgi](../../.claude/skills/ssq-form-cgi/SKILL.md); после правок — чек-лист «Форма» из [docs/common/qa.md](../../docs/common/qa.md).

**Python-CGI без зависимостей на голой stdlib:**
- Why fragile: сбой Telegram API уходит в 502 (таймаут 5s), без retry/очереди; при росте потока заявок это главный лимит; тестов CGI в текущем каркасе нет (см. [TESTING.md](TESTING.md)).
- Safe modification: не менять контракт обработки без явного решения; безопасность — [ADR-004](../../docs/adr/site/adr004-form-cgi-security.md).

**Правки хедера/контактов во все страницы:**
- Why fragile: хедер/футер скопированы в 16 файлов; забытая страница уходит lint-parity только при расхождении разметки — смысловые расхождения (например, чужой телефон) автоматические гейты не ловят.
- Safe modification: правка контактов = правка всех затронутых страниц + `grep -rc` сверки (см. [README.md](../../README.md) — карта URL↔файл).
