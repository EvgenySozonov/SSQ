---
title: "Удалён ingest-снимок планирования: реестры живут в ADR и REQUIREMENTS, а не в артефактах GSD"
author: EvgenySozonov
date: 2027-01-01
branch: main
cost: { minutes: 19, tokens: 838906 }
id: l-94aee74c
scope: repo
status: active
src: agent
touches:
  - ".planning/INGEST-CONFLICTS.md"
  - ".planning/PROJECT.md"
  - ssq-site/www/portfolio/index.html
  - docs/common/memory.md
  - docs/common/ux-patterns.md
  - docs/common/test-case.md
  - ssq-site/www/styles/app.css
---

## Decided
Владелец (2026-01-01): `.planning/intel/` (decisions, requirements, constraints, context,
SYNTHESIS, classifications/*.json) и `.planning/INGEST-CONFLICTS.md` — артефакты разового
`/gsd-ingest-docs` от 2026-10-27 по Astro-состоянию репо — удалены как не источник истины.
Действующие реестры: `.planning/PROJECT.md`, `.planning/REQUIREMENTS.md`, `docs/adr/`.
Перед добавлением класса в страницы `ssq-site/www/` сверять его с собранным `app.css`
(grep по `.класс`), иначе брать действующий паттерн с другой страницы. Сборка Tailwind v4
включает только утилиты, которые уже встречаются в разметке, — `app.css` в репозитории
готовый артефакт, а не полный набор Tailwind.

## Tried and ruled out
«Починить» битые ссылки внутри intel на актуальные пути — отклонено: это цитаты путей
источников на дату ingest (`docs/memory.md`, `docs/product.md`, `docs/adr/ADR-003-*.md`,
`example/index.html`), переписав их, снапшот начал бы врать о происхождении записей.
Оставлять папку с пометкой «историческое» — отклонено владельцем: мёртвый груз в проверке ссылок.
`flex flex-wrap gap-3` для ряда кнопок в новом пустом состоянии `/portfolio/` — отклонено:
`.gap-3` в сборке нет (есть gap-1,2,4,5,6,8,10,12), кнопки слиплись бы без зазора.
Заменено на существующий паттерн `mt-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-6`.
Проверка класс-сравнением вручную — отклонено: 75 классов на страницу, ошибка ловится только
скриптом; page-audit её не видит (он проверяет контраст, скролл, alt, id, порядок заголовков).

## Watch out
`.planning/intel/` — штатный каталог вывода GSD (`bin/lib/intel.cjs`, `INTEL_DIR`), при
следующем `/gsd-ingest-docs` или `gsd-intel-updater` создастся заново с другими файлами
(`api-map.json`, `stack.json`, `arch-decisions.json`). Его появление — не повод
восстанавливать md-снапшот из истории.
Заголовок Constraints в PROJECT.md больше не имеет «полного реестра» — источники перечислены
явно, при добавлении ограничения править docs/adr или docs/common/qa.md, не PROJECT.md.

In the code:
- удалено: `.planning/intel/*.md`, `.planning/intel/classifications/*.json` (14), `.planning/INGEST-CONFLICTS.md`
- `.planning/PROJECT.md:50` — заголовок Constraints → docs/adr/, docs/common/qa.md, CLAUDE.md
- проверка: `node .claude/helpers/md-link-check.cjs $(git ls-files '*.md')` — в `.planning/` 0 битых
`page-audit.cjs` «чисто» не значит «вёрстка верна»: отсутствующий класс не даёт ни замечания,
ни ошибки в консоли. Перед сдачей страницы прогонять сверку классов со `app.css` и смотреть
скриншот; при реально новой утилите — `cd design-os && npm run tokens:build` не поможет,
класс-слой живёт в `ssq-site/www/styles/app.css` и правится там.

- сверка: node-скрипт, который вытаскивает `class="..."` из страницы и ищет `.имя` в `ssq-site/www/styles/app.css` (для `sm:` и `/` экранировать)
- пример поломки/фикса: `ssq-site/www/portfolio/index.html`, блок кнопок под карточкой пустого состояния
- эталон ряда кнопок: `class="mt-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-6"` — 2 вхождения в `www/`
