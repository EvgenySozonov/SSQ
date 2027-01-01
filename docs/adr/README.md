# ADR — архитектурные решения

Нумерация сквозная по проекту; файлы сгруппированы по продукту:

| Папка | Что |
|---|---|
| [site/](site/) | ADR-001…013 — сайт (`www/`, статика, деплой, форма, дизайн-система) |
| [platform/](platform/) | ADR-014+ — операционный контур (`ssq-platform`: backend, кабинет, ЛК клиента) |
| [common/](common/) | решения, затрагивающие оба продукта: [ADR-019](common/adr019-monorepo-ssq.md) — монорепо SSQ; [ADR-020](common/adr020-shared-design-os.md) — общий Design OS |

Формат: Статус / Контекст / Решение / Последствия, номер по порядку. Указатель по номерам с краткими формулировками — [docs/common/memory.md](../common/memory.md). Правила ведения — [.claude/rules/docs-truth.md](../../.claude/rules/docs-truth.md).
