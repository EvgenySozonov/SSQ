# SSQ — сайт и операционный контур «Умного квадрата»

## Документация

| Документ                                                                                                           | О чём                                                                            |
| ------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------- |
| [docs/](docs/README.md)                                                                                            | Карта групп документации: общее / сайт / платформа                                |
| [docs/platform/](docs/platform/README.md)                                                                          | Операционный контур: спеки модулей API, админка, ЛК клиента                      |
| [docs/common/product.md](docs/common/product.md) | Продукт: цели, аудитория, структура услуг по направлениям; каркас — [ADR-003](docs/adr/site/adr003-static-website-no-build.md), карта — секция «Карта URL↔файл» ниже |
| [docs/common/design-system/index.md](docs/common/design-system/index.md)                                                          | Дизайн-система SSQ: карта, токены/роли, guidelines, эталоны паттернов            |
| [design-os/README.md](design-os/README.md)                                                                          | Design OS: DTCG → Style Dictionary → tokens.css, линтеры, Storybook, governance  |
| [.planning/codebase/ARCHITECTURE.md](.planning/codebase/ARCHITECTURE.md)                                           | Архитектура: карта маршрутов, данные, форма, деплой |
| [docs/architecture/site/c4/](docs/architecture/site/c4/README.md)                                                            | C4-модель (Structurizr DSL): контекст, контейнеры, поток заявки, деплой          |
| [docs/common/ux-patterns.md](docs/common/ux-patterns.md)                                                                         | UX-карта: путь заявки, экраны и переходы, состояния формы, разрывы пути          |
| [.planning/ROADMAP.md](.planning/ROADMAP.md)                                                                       | Порядок реализации (фазы v1.0/v1.1), GSD                                         |
| [.planning/archive/plans/ssq-site-implementation-plan.md](.planning/archive/plans/ssq-site-implementation-plan.md) | Детальный план 13 шагов (архив, task-level детали)                               |
| [docs/common/qa.md](docs/common/qa.md)                                                                                           | Правила тестирования до автоматизации                                            |
| [docs/common/security-checklist.md](docs/common/security-checklist.md)                                                           | Последовательная проверка безопасности перед выкатом (секреты, CGI, деплой, 152-ФЗ) |
| [docs/common/test-case.md](docs/common/test-case.md)                                                                             | Сценарии приёмки «что увидеть глазами»                                           |
| [docs/common/memory.md](docs/common/memory.md)                                                                                   | Лог не-архитектурных решений + указатель на ADR                                   |
| [docs/adr/](docs/adr/README.md)                                                                                              | Архитектурные решения (ADR-001…016) по папкам продуктов: `site/`, `platform/`, `common/` |
| [.planning/STATE.md](.planning/STATE.md)                                                                           | Состояние проекта прямо сейчас (GSD)                                             |
| [docs/site/reports/report001-acceptance-report-in-repo.md](docs/site/reports/report001-acceptance-report-in-repo.md)                 | Отчёт приёмки 18.10 + доказательства AI-среды (эксперимент path-scope, скрины)    |
| [docs/site/content/strategy.md](docs/site/content/strategy.md)                                                               | Позиционирование и факты компании для страниц сайта                              |
| [docs/site/reports/](docs/site/reports/)                                                                                     | Отчёты приёмки и ревью (`reportNNN-…`, дата внутри документа)                   |
| [.planning/codebase/STACK.md](.planning/codebase/STACK.md)                                                         | Полное описание стека и решений                                                  |


## Структура репозитория

Группы документации — [docs/README.md](docs/README.md) (общее / сайт / платформа). Снимок структуры кода — [.planning/codebase/STRUCTURE.md](.planning/codebase/STRUCTURE.md).

```
ssq-site/    сайт: www/ (статика на Vercel), example/, tools/, tests/
ssq-platform/ операционный контур: apps/ (api, admin), packages/, infra/ (Docker, деплой)
design-os/   общая дизайн-система: токены → CSS для сайта и тема для кабинета (ADR-020)
docs/        документация обоих продуктов: common/, site/, platform/, adr/, architecture/
.planning/   GSD: фазы NN-site-…, NN-platform-…
.claude/     правила, скиллы, хелперы   .trail/ — граф кода и learnings
```

Решение о монорепо — [ADR-019](docs/adr/common/adr019-monorepo-ssq.md) (отменяет [ADR-015](docs/adr/platform/adr015-two-repos-three-deploys.md)).


<!-- Карта сайтовых страниц (генерируется) -->
### Карта URL↔файл

<!-- site-map:begin -->
<!-- Карта ниже ГЕНЕРИРУЕТСЯ: node .claude/helpers/site-map-build.cjs (источник — дерево www/). Руками не править. -->

| URL | Файл |
|---|---|
| `/contacts/` | [ssq-site/www/contacts/index.html](ssq-site/www/contacts/index.html) |
| `/` | [ssq-site/www/index.html](ssq-site/www/index.html) |
| `/legal/privacy/` | [ssq-site/www/legal/privacy/index.html](ssq-site/www/legal/privacy/index.html) |
| `/portfolio/` (noindex) | [ssq-site/www/portfolio/index.html](ssq-site/www/portfolio/index.html) |
| `/services/elektromontazh/` | [ssq-site/www/services/elektromontazh/index.html](ssq-site/www/services/elektromontazh/index.html) |
| `/services/elektromontazh/podklyuchenie-plit-i-tehniki/` | [ssq-site/www/services/elektromontazh/podklyuchenie-plit-i-tehniki/index.html](ssq-site/www/services/elektromontazh/podklyuchenie-plit-i-tehniki/index.html) |
| `/services/elektromontazh/razvodka-elektriki/` | [ssq-site/www/services/elektromontazh/razvodka-elektriki/index.html](ssq-site/www/services/elektromontazh/razvodka-elektriki/index.html) |
| `/services/elektromontazh/ustanovka-shchita/` | [ssq-site/www/services/elektromontazh/ustanovka-shchita/index.html](ssq-site/www/services/elektromontazh/ustanovka-shchita/index.html) |
| `/services/elektromontazh/zamena-provodki/` | [ssq-site/www/services/elektromontazh/zamena-provodki/index.html](ssq-site/www/services/elektromontazh/zamena-provodki/index.html) |
| `/services/elektromontazh/zamena-rozetok-vyklyuchateley/` | [ssq-site/www/services/elektromontazh/zamena-rozetok-vyklyuchateley/index.html](ssq-site/www/services/elektromontazh/zamena-rozetok-vyklyuchateley/index.html) |
| `/services/` | [ssq-site/www/services/index.html](ssq-site/www/services/index.html) |
| `/services/umniy-dom/` | [ssq-site/www/services/umniy-dom/index.html](ssq-site/www/services/umniy-dom/index.html) |
| `/services/umniy-dom/umnoe-rele-osvescheniya/` | [ssq-site/www/services/umniy-dom/umnoe-rele-osvescheniya/index.html](ssq-site/www/services/umniy-dom/umnoe-rele-osvescheniya/index.html) |
| `/services/umniy-dom/umnye-rozetki/` | [ssq-site/www/services/umniy-dom/umnye-rozetki/index.html](ssq-site/www/services/umniy-dom/umnye-rozetki/index.html) |
| `/services/umniy-dom/umnyy-dom-pod-klyuch/` | [ssq-site/www/services/umniy-dom/umnyy-dom-pod-klyuch/index.html](ssq-site/www/services/umniy-dom/umnyy-dom-pod-klyuch/index.html) |
| `/services/umniy-dom/umnyy-termostat/` | [ssq-site/www/services/umniy-dom/umnyy-termostat/index.html](ssq-site/www/services/umniy-dom/umnyy-termostat/index.html) |

Свежая карта: скрипт `site-map-build.cjs` (`--check` — гейт qa.md). Счётчик страниц: `16`.
<!-- site-map:end -->

## Как агент работает в проекте

Состав (правила и границы — [CLAUDE.md](CLAUDE.md), главный источник; доказательства работы среды — отчёт приёмки [2026-10-18](docs/site/reports/report001-acceptance-report-in-repo.md)):

- **Правила и границы** — [CLAUDE.md](CLAUDE.md) (главный источник): границы («не удалить/не править вне проекта/не коммитить без спроса»), формат ответа, правило деплоя. Разрешительная политика — [.claude/settings.json](.claude/settings.json) (allow: гейты+коммит; ask: push; deny: `.env` и разрушающие операции).
- **Path-scoped rules** — `.claude/rules/*.md`, зоны через frontmatter `paths:`; при обращении к файлу зоны правило инжектится в контекст (system hook):

| Правило | Зона (`paths:`) | Что enforced |
|---|---|---|
| `style-tokens.md` | `ssq-site/www/**` | design-значения, reduced-motion |
| `form-cgi.md` | `api/**`, `ssq-site/www/contacts/**` | контракт формы (ssq-form-cgi), чек-лист qa.md после правок |
| `deploy-secrets.md` | `.env*`, `ssq-site/www/**` | `.env` вне git, секреты вне docroot |
| `docs-truth.md` | `docs/**`, [CLAUDE.md](CLAUDE.md) | синхронность докса и кода, лог решений в memory.md |

> Прежние зоны `site/src/**` (astro-code.md, typescript-strict.md) удалены вместе с каркасом.

- **Скиллы** — `.claude/skills/`; один-лайнеры:
  - `ssq-design-system` — тема AYOCIN + Design OS: DTCG-источник, генерация токенов, паттерны-эталоны.
  - `ssq-form-cgi` — контракт формы: поля, honeypot, rate-limit, 400/502, секреты; доставка — [ssq-site/www/api/contact.js](ssq-site/www/api/contact.js) → Telegram ([ADR-013](docs/adr/site/adr013-form-vercel-function-telegram.md)).
  - `ssq-deploy-vercel` — выкат/откат на Vercel: Git-connect, авто-деплой, preview по PR, env-секреты; `ssq-deploy-beget` — DEPRECATED ([ADR-012](docs/adr/site/adr012-vercel-hosting.md)).
  - `ssq-add-service-content` — добавление направления/услуги: страницы, карточки, цены «по смете», карта, гейты; субагент — `functional-admin` (`.claude/agents/`).
  - `ssq-section-spec` / `ssq-design-screen` / `ssq-export-product` — процесс Design OS «логика → код» ([ADR-011](docs/adr/site/adr011-design-os-product-plan.md)): спека → React-компонент → пакет; активация с Phase 2.
  - (официальный) `webapp-testing` — Playwright-инструментарий браузера для проверок UI.
- **Стек AI-среды**: Trail-code (`.trail/` — граф кода и learnings; поиск по коду — `trail ask`/`trail grep`), claude-mem (перекрёстная сессийная память и to-do-стейт), superpowers (процессные скиллы: brainstorm → план → test-first), GSD Core (фазовый workflow — см. выше), Playwright MCP (браузерные проверки).
- **Гейты перед завершением любой правки** — пять линтеров Design OS (`cd design-os && npm run lint`, [ADR-008](docs/adr/site/adr008-quality-gates.md)) + ручные проверки из [docs/common/qa.md](docs/common/qa.md).

## Workflow (GSD Core)

Работа ведётся по фазам из [.planning/ROADMAP.md](.planning/ROADMAP.md) (4 фазы v1.0 + 3 фазы v1.1+):

1. `/gsd-plan-phase 1` — план фазы (`PLAN.md` в `.planning/phases/…`).
2. `/gsd-execute-phase 1` — исполнение (атомарные коммиты, гейты).
3. `/gsd-verify-work` / `/gsd-ship` — приёмка и выкат.
- Ситуативный вход: `/gsd-next` (определяет состояние и маршрут) и `/gsd-manager` (командный центр).

**Прослеживаемость решений.** Через discuss→plan идут не только фазы — визуал и референсы тоже:

| Решение | Где решено и обосновано |
|---|---|
| Тема оформления («Ночная медь» → Solstice → AYOCIN, AA-адаптация токенов) | [ADR-005](docs/adr/site/adr005-design-system-ayocin.md); канон темы — [design-system/index.md](docs/common/design-system/index.md) |
| Перенос приёмов из референс-досье GWI (8 приёмов) | [globalwaveintegration-reference.md](docs/site/references/globalwaveintegration-reference.md) |
| Каркас направлений `lines.json` + zod-схемы (Astro-каркас, снят 2026-12-09) | [01-CONTEXT.md](.planning/phases/01-site-dannye-i-karkas-uslug/01-CONTEXT.md) → [01-01-PLAN.md](.planning/phases/01-site-dannye-i-karkas-uslug/01-01-PLAN.md) |
| Контракт формы | скилл [ssq-form-cgi](.claude/skills/ssq-form-cgi/SKILL.md); доставка — [ADR-013](docs/adr/site/adr013-form-vercel-function-telegram.md) |

## Запуск для проверки

Сайт (`www/`, статический HTML, без сборки):

```bash
cd ssq-site/www && python3 -m http.server 8000   # → http://localhost:8000
```

Деплой — Vercel: push в `main` (репозиторий `EvgenySozonov/ssq-site`) запускает авто-деплой статики `www/`; preview-деплои — по PR. Секреты (например `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` для формы) — в Environment Variables проекта Vercel, в git их нет. Порядок выката, откат и проверка — скилл [ssq-deploy-vercel](.claude/skills/ssq-deploy-vercel/SKILL.md); прежний Beget-контур снят ([ADR-012](docs/adr/site/adr012-vercel-hosting.md)).

Форма заявок в локальном запуске не работает: `/api/contact` — серверная функция Vercel, `python3 -m http.server` её не исполняет (валидация и состояния проверяются в браузере, доставка — на preview-деплое; код — [ssq-site/www/api/contact.js](ssq-site/www/api/contact.js)).

## С чего начать

1. [.planning/STATE.md](.planning/STATE.md) — состояние «прямо сейчас» и следующий шаг.
2. [.planning/ROADMAP.md](.planning/ROADMAP.md) — что за чем.
