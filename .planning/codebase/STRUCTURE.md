# Repository Structure

> Снапшот карты (2026-12-17), не конкурирующий источник истины: актуальная карта
> URL↔файл — [README.md](../../README.md) (секция «Карта URL↔файл», генерируется
> `site-map-build.cjs`); правило расширения — скилл
> [ssq-add-service-content](../../.claude/skills/ssq-add-service-content/SKILL.md).
> Astro-структура `site/` снята 2026-12-09; описание — в git-истории.

## Текущая структура

```text
ssq-site/www/            # прод: 16 HTML-страниц + styles/ + images/ + api/
ssq-site/example/        # одностраничный референс-макет (read-only, не деплоится)
ssq-site/tools/          # telegram-check.cjs и прочие скрипты сайта
ssq-site/tests/          # тесты формы (contact.test.cjs)
ssq-platform/            # контур: apps/ (api, admin), packages/, infra/ (Docker, деплой)
design-os/               # общая дизайн-система: DTCG-токены, Style Dictionary, линтеры, Storybook, governance
docs/                    # документация обоих продуктов: common/, site/, platform/, adr/, architecture/
.claude/                 # правила (.claude/rules), скиллы, hooks, helpers, settings
.planning/               # GSD: PROJECT/REQUIREMENTS/ROADMAP/STATE, codebase/ (эта карта), phases/, archive/
.trail/                  # граф кода (cache/generated) и learnings (immutable past: не редактировать)
```

Полная карта URL↔файл — [README.md](../../README.md) (секция «Карта URL↔файл»); решения —
[docs/adr](../../docs/adr/) (ADR-001…020; монорепо — [ADR-019](../../docs/adr/common/adr019-monorepo-ssq.md)).
Снапшот соответствует монорепо с 2026-12-31.

## Что где описано

| Область | Док |
|---|---|
| Карта сайта | секция «Карта URL↔файл» [README.md](../../README.md); форма — скилл ssq-form-cgi; деплой — скилл ssq-deploy-vercel |
| Продукт, аудитория, структура услуг | [docs/common/product.md](../../docs/common/product.md) |
| Дизайн-система AYOCIN | [docs/common/design-system/index.md](../../docs/common/design-system/index.md) |
| Design OS (токены, гейты) | [design-os/README.md](../../design-os/README.md) |
| C4-модель | [docs/architecture/site/c4/README.md](../../docs/architecture/site/c4/README.md) |
| Контракт формы (функция Vercel) | [.claude/skills/ssq-form-cgi/SKILL.md](../../.claude/skills/ssq-form-cgi/SKILL.md) |
