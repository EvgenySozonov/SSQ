# Onboarding Summary

> Снапшот онбординга GSD (2026-10-27, ревизия 2026-12-17; статусы сверены 2027-01-01).
> Актуальное состояние — [.planning/ROADMAP.md](../ROADMAP.md) и [.planning/STATE.md](../STATE.md).

## Project State
- PROJECT.md: present (актуализирован 2027-01-01: хостинг Vercel, форма — функция `/api/contact`)
- REQUIREMENTS.md: present (acceptance Phase 1 переписаны под ADR-003, старые JSON — superseded)
- ROADMAP.md: present (Phase 1: 8/8 планов, принята по UAT 2026-12-22; Phase 2 — частично)
- STATE.md: present (status: planning, completed_phases: 1)

## Codebase Context
- Brownfield repo: yes
- Map readiness: complete (регенерирована 2026-12-17 под каркас `ssq-site/www/` без Astro)
- Codebase map: .planning/codebase/ (7/7 доков; снапшоты-указатели, истина — README «Карта URL↔файл» + docs/adr/)
- Fast map available: yes

## Docs Context
- Existing ADR/PRD/SPEC/RFC candidates: 14 файлов, 13 классификаций (1 ADR, 1 PRD, 4 SPEC, 7 DOC-групп — 8 DOC-файлов, отчёт приёмки учтён); ingest датирован 2026-10-27, его снимок `.planning/intel/` удалён 2027-01-01. С 2026-12-12 архитектурные решения живут в docs/adr/ (сейчас ADR-001…020) — при новом ingest классифицировать их заново.

## Owner Resolutions (2026-10-27)
- lines.json contract: `{ slug, title, tagline, order }` (accentColor отклонён) — историческое: контракт снят вместе с Astro-каркасом (superseded [docs/adr/site/adr003-static-website-no-build.md](../../docs/adr/site/adr003-static-website-no-build.md), 2026-12-09)
- React вне первого релиза: калькулятор/фильтр — фазы v1.1+, React-инфраструктуры нет; действует (DEC-react-deferred)
- Метрика успеха: «Готов к выкату» (см. .planning/PROJECT.md; актуализирована под статический каркас 2026-12-16)

## Recommended Next Step
- Phase 2: применить D-01 (цены «по смете» вместо «от … ₽») и остальные решения [02-CONTEXT](../phases/02-site-premialnaya-glavnaya/02-CONTEXT.md), затем `/gsd-plan-phase 2`.
- Phase 3: `/pricing/`, `/about/`, 404 — `/gsd-plan-phase 3`.
