# ADR-019: Монорепо SSQ — сайт и контур в одном репозитории

- **Статус**: Accepted
- **Дата**: 2026-12-31
- **Связано**: [ADR-015](../platform/adr015-two-repos-three-deploys.md) (отменяется), [ADR-017](../platform/adr017-vps-docker-deploy.md) (деплой не меняется), [ADR-014](../platform/adr014-operational-monolith.md)

## Контекст

- Код жил в двух репозиториях (`ssq-site`, `ssq-platform`), а вся документация обоих продуктов — в репозитории сайта: `docs/{common,site,platform}`, `docs/adr/{common,site,platform}`, `docs/architecture/…`, `.planning/` (GSD), `.claude/`, `.trail/`.
- Следствия, накопившиеся к концу 2026-12:
  - планы и спецификации контура ведутся в чужом репозитории (`docs/platform/specs`, `docs/platform/plans`), агентские правила и граф кода — только у сайта;
  - генератор `schema.md` и гейт схемы ходят между репозиториями (`../SSQ-site/docs/…`), ссылки в доках держатся на `../ssq-platform`;
  - 91 перекрёстная ссылка между докax двух продуктов внутри одного дерева при разрезанном коде.
- Деплой уже разделён не репозиториями, а путями: сайт — статика `www/` на Vercel ([ADR-012](../site/adr012-vercel-hosting.md)), контур — образы в GHCR и VPS Beget ([ADR-017](../platform/adr017-vps-docker-deploy.md)).
- Владелец один, работает с агентами: единый контекст (правила, planning, trail, доки) ценнее, чем раздельные репозитории.

## Решение

- Один репозиторий **SSQ** (бывший `ssq-site`). Раскладка:
  - `ssq-site/` — `www/`, `example/`, `tools/`, `tests/` (design-os вынесен в корень — [ADR-020](adr020-shared-design-os.md));
  - `ssq-platform/` — `apps/`, `packages/`, `infra/` (влит `git subtree` с сохранением истории);
  - `docs/` — без переезда: `common/`, `site/`, `platform/`, `adr/`, `architecture/`;
  - `.planning/`, `.claude/`, `.trail/`, [CLAUDE.md](../../../CLAUDE.md), [README.md](../../../README.md) — в корне, одни на оба продукта.
- Фазы GSD: каталоги `phases/NN-<продукт>-<слаг>` (`01-site-…`, `02-site-…`, далее `03-platform-…`). Номер первым — требование парсера `phase-id.cjs`; продукт — для группировки в имени.
- CI: два независимых workflow с фильтрами путей — `ci-site` (`ssq-site/**`, `docs/**`, `.claude/**`) и `ci-platform` (`ssq-platform/**`); `deploy` реагирует на успех `ci-platform`.
- Деплой не меняется по существу: Vercel — Root Directory `ssq-site/www`; GH Actions собирает образы из `ssq-platform/` и выкатывает на VPS по тегу.
- Исходный репозиторий `ssq-platform` на GitHub архивируется (read-only); каталог в монорепо носит то же имя `ssq-platform/`, дальнейшая работа — только в монорепо.

## Последствия

- Один `npm`-контекст контура ([ssq-platform/package.json](../../../ssq-platform/package.json)), один GSD-проект, один trail-граф, один набор правил.
- Генератор схемы пишет в [docs/platform/specs/schema.md](../../platform/specs/schema.md) без междоменных путей (`--out ../docs/…`).
- Ссылки доков на код получают префикс `ssq-site/`; внутренние ссылки `docs/` не меняются.
- Vercel: смена Root Directory — ручной шаг владельца до первого деплоя после переезда.
- Образы GHCR и SSH-выкат остаются как были; меняется только репозиторий, из которого собирается образ.
- Откат: до архивации `ssq-platform` остаётся рабочим; история в монорепо — через `git subtree`, обратное отделение возможно (`git subtree split`).
