---
title: "Удалён ingest-снимок планирования: реестры живут в ADR и REQUIREMENTS, а не в артефактах GSD"
author: EvgenySozonov
date: 2027-01-01
branch: main
cost: { minutes: 16, tokens: 643486 }
id: l-94aee74c
scope: repo
status: active
src: agent
touches:
  - ".planning/INGEST-CONFLICTS.md"
  - ".planning/PROJECT.md"
---

## Decided
Владелец (2026-01-01): `.planning/intel/` (decisions, requirements, constraints, context,
SYNTHESIS, classifications/*.json) и `.planning/INGEST-CONFLICTS.md` — артефакты разового
`/gsd-ingest-docs` от 2026-10-27 по Astro-состоянию репо — удалены как не источник истины.
Действующие реестры: `.planning/PROJECT.md`, `.planning/REQUIREMENTS.md`, `docs/adr/`.

## Tried and ruled out
«Починить» битые ссылки внутри intel на актуальные пути — отклонено: это цитаты путей
источников на дату ingest (`docs/memory.md`, `docs/product.md`, `docs/adr/ADR-003-*.md`,
`example/index.html`), переписав их, снапшот начал бы врать о происхождении записей.
Оставлять папку с пометкой «историческое» — отклонено владельцем: мёртвый груз в проверке ссылок.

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
