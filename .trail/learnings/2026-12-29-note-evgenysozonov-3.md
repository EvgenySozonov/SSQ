---
title: "Имена доков: тип и трёхзначный номер слитно, дата только внутри"
author: EvgenySozonov
date: 2026-12-29
branch: main
cost: { minutes: 6, tokens: 126901 }
id: l-e827db92
scope: repo
status: active
replaces: l-76d873de
src: agent
touches:
  - CLAUDE.md
  - ".planning/codebase/CONVENTIONS.md"
  - docs/platform/plans/plan001-slice-1.md
  - docs/platform/plans/plan002-vps-rollout.md
  - docs/site/reports/report001-acceptance-report-in-repo.md
  - README.md
  - docs/platform/specs/schema.md
  - design-os/product-plan/README.md
---

## Decided
Владелец (2026-12-30): имя отдельного файла доков — `[тип][NNN]-[тема].md`, пример `spec001-platform-design.md`. Тип латиницей в нижнем регистре (`plan`, `spec`, `report`, `shot`, `adr`), номер из трёх цифр с ведущими нулями, тема kebab-case, разделитель только дефис. Правило распространено и на ADR: файлы `ADR-017-vps-docker-deploy.md` → `adr017-vps-docker-deploy.md` (номера ADR не менялись, идентификатор «ADR-017» в текстах остаётся). Дату в начало имени не добавлять: дата — внутри документа строкой `Дата: YYYY-MM-DD` (у ADR — в строке «Статус»). Номер — по порядку создания внутри каталога и типа, закрепляется и не переиспользуется. Отчёт usability при повторном ревью того же объекта перезаписывается.

Выполнено 2026-12-30: 38 переименований (20 доков/скриншотов + 18 ADR), ссылки обновлены в ~92 файлах, md-link-check по 159 md — 0 битых, site-map --check зелёный.

In the code: CLAUDE.md (раздел «Правило нейминга файлов в проектах»), .claude/rules/docs-truth.md, .planning/codebase/CONVENTIONS.md, .claude/skills/ssq-usability-heuristics/SKILL.md (имя файла-отчёта), каталоги docs/adr/{site,platform}, docs/platform/{plans,specs}, docs/site/{specs,reports}.
Ссылки на каталоги проверять по тому, что есть в git, а не по локальной ФС. В design-os/product-plan/README.md ссылка на `.claude/commands/` резолвилась локально (каталог пустой и неотслеживаемый), но в свежем clone его нет — гейт падал. Цель заменена на `.claude/skills/` с указанием скилла gsd-discuss-phase.

## Tried and ruled out
- `[тип+номер] — [тема].md` с тире и пробелами — отклонено владельцем: пробелы в именах дают кодирование в ссылках.
- Kebab-case без типа и номера, только снятие даты — отклонено: терялись сортировка по типу и тип в имени.
- Русифицированная формула (`план-1 — …`) — отклонено: кириллица в путях.
- Верхний регистр типа (`ADR006-…`) — не выбран: пример владельца задаёт нижний (`spec001`).
- Версионирование отчётов (`…-2.md` вместо перезаписи) — отклонено.
Локальный прогон `.claude/helpers/md-link-check.cjs` без `--strict` — не ловит: exit 0 при пустом каталоге. CI запускает `--strict` и только по изменённым md (`.trail/**`, `.planning/**` исключены).

## Watch out
`docs/platform/specs/schema.md` генерируется (`infra/schema-doc.mjs` в ssq-platform) — под нумерацию не переводить. `.planning/intel/**` — generated GSD, в нём остались старые имена как исходные пути (регенерируется /gsd-ingest-docs). Ссылки в .planning до этой правки вели в `docs/adr/` без подпапки продукта — при массовой замене имён пути исправлены на `docs/adr/{site|platform}/`.
Битая ссылка всплывает не в своём файле, а при первой правке, задевающей его (массовое переименование вскрыло давнюю проблему). Перед push гонять ту же команду, что CI: diff изменённых md от базы в `xargs node .claude/helpers/md-link-check.cjs --strict`. Локальное `ls` — не доказательство: пустые каталоги в git не живут.

In the code: design-os/product-plan/README.md (таблица маппинга фаз), .claude/helpers/md-link-check.cjs (проверка относительных ссылок и режим --strict), джоба site в GitHub Actions (шаг «ссылки в markdown (изменённые файлы)»).
