# ADR-020: Design OS — общий пакет монорепо, а не часть сайта

- **Статус**: Accepted
- **Дата**: 2027-01-01
- **Связано**: [ADR-019](adr019-monorepo-ssq.md) (монорепо), [ADR-005](../site/adr005-design-system-ayocin.md) (тема AYOCIN), [ADR-006](../site/adr006-design-os.md) (Design OS: токены и линтеры), [ADR-008](../site/adr008-quality-gates.md) (гейты)

## Контекст

- Дизайн-система жила внутри сайта (`ssq-site/design-os/`): DTCG-токены, Style Dictionary, Storybook, пять линтеров, product-plan.
- Операционный контур — второй продукт той же компании, и его кабинет на React рисуется без бренда: в [styles.css](../../../ssq-platform/apps/admin/src/styles.css) цвета AYOCIN вбиты руками (`#f5f1e8`, `#2b2118`, `#4b5a3f`), пакет `packages/ui` пуст.
- Итог: два источника правды о визуале, токены дрейфуют от продукта к продукту; спека среза 1 требует «экраны на токенах AYOCIN», подключить их было неоткуда.
- Слои дизайн-системы разные: токены — общие для бренда; линтеры anatomy/parity — контракт статических страниц сайта; для платформы нужен CSS-слой темы и позже свой гейт хардкода.

## Решение

- `design-os/` переезжает в корень монорепо и принадлежит обоим продуктам.
- Общее ядро: `design-os/tokens/*.json` (DTCG) → сгенерированный `tokens.css` (каталог `design-os/build/`) — единственный источник значений; `design-os/governance/` (CHANGELOG, ADOPTION).
- Выкладка токенов двумя целями: `tokens:deploy:site` → [ssq-site/www/styles/tokens.css](../../../ssq-site/www/styles/tokens.css), `tokens:deploy:platform` → [ssq-platform/packages/ui/tokens.css](../../../ssq-platform/packages/ui/tokens.css); `tokens:deploy` выполняет обе.
- Платформа: `packages/ui` публикует `./tokens.css` (exports), кабинет импортирует его до своих стилей и держит в `styles.css` только раскладку; значения — через `var(--color-…)`, `var(--font-sans)`, `var(--radius-…)`.
- Сайтовые гейты (lint-tokens/visual/parity/adoption/anatomy + Storybook + product-plan) остаются при design-os, но проверяют `ssq-site/www`. Гейт хардкода для `apps/**/*.{css,tsx}` — отдельная задача после подключения темы.
- CI: шаг «Design OS — токены и линтеры» в `ci-site` дополнительно проверяет, что [ssq-platform/packages/ui/tokens.css](../../../ssq-platform/packages/ui/tokens.css) не отстаёт (`git diff --exit-code`).

## Последствия

- Один бренд, один источник значений; правка токена меняет сайт и кабинет одной командой.
- `packages/ui/tokens.css` — генерируемый и коммитируемый артефакт: сборка кабинета не требует Node-окружения design-os.
- Визуал кабинета приведён к AYOCIN (крем/эспрессо, Manrope) — это осознанное изменение внешнего вида админки, требует взгляда владельца.
- Перенос design-os из `ssq-site/` обновил пути в 52 файлах (доки, скиллы, линтеры, `os.json`, CI); линтеры находят корень по `.git`, поэтому дальнейшие переезды дешевле.
