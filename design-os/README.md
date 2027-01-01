# SSQ Design OS

Дизайн-система «Умного квадрата»: единственный источник визуальных значений для
сайта и операционного контура. Решения — [ADR-005](../docs/adr/site/adr005-design-system-ayocin.md)
(тема AYOCIN), [ADR-006](../docs/adr/site/adr006-design-os.md) (Design OS),
[ADR-020](../docs/adr/common/adr020-shared-design-os.md) (общий пакет монорепо).
Дизайн-док — [spec002-design-os-design.md](../docs/site/specs/spec002-design-os-design.md).

С 2026-12-19 Design OS расширен процессом планирования секций «логика → код»
(модель [Builder Methods](https://github.com/buildermethods/design-os)): спека
секции + TS data-shape + sample data до компонентов; скиллы `ssq-section-spec` →
`ssq-design-screen` → `ssq-export-product`, пакет — [product-plan/](product-plan/README.md),
решение — [ADR-011](../docs/adr/site/adr011-design-os-product-plan.md).

## Зачем нужна

Бренд один, продуктов два: статический сайт (`ssq-site/`) и React-кабинет с API
(`ssq-platform/`). Без общего источника значения расползаются: у сайта крем
`#fcf6ec`, у админки — свой `#f5f1e8`, шрифт Inter вместо Manrope, кнопки с другим
акцентом. Design OS убирает эту развилку и делает дизайн проверяемым, а не
«на глаз».

## Какие задачи решает

| Задача | Механизм | Гейт |
|---|---|---|
| Один набор значений на оба продукта | DTCG `tokens/*.json` → Style Dictionary → CSS-переменные | `lint-tokens` |
| Без хардкода цветов в разметке сайта | значения только из `tokens.css` | `lint-visual` |
| Одинаковые шапка/подвал на всех страницах | сверка 16 страниц `ssq-site/www` | `lint-parity` |
| Структура страницы не разъезжается при правках | контракт `anatomy` в [os.json](os.json) | `lint-anatomy` |
| Видно, какие страницы реально используют систему | метрика → [governance/ADOPTION.md](governance/ADOPTION.md) | `lint-adoption` |
| Агент получает контракт, а не пересказ дизайна | [os.json](os.json): пути, гейты, agent contract, запреты | `lint-tokens` (валидация манифеста) |
| Дизайн-решения фиксируются с историей | semver в [governance/CHANGELOG.md](governance/CHANGELOG.md) | — |
| Секция проектируется до кода | [product-plan/](product-plan/README.md): спека → data-shape → sample data | TDD-спека секции |

## Как устроена

```
design-os/
├── tokens/            DTCG-источник: примитивы, семантика, tailwind-base.json (машинный слой)
├── build/             сгенерированный CSS-слой tokens.css (gitignored; вход для выкладки)
├── lints/             пять гейтов на python3 (stdlib), читают os.json и ssq-site/www
├── governance/        GOVERNANCE.md, CHANGELOG.md (semver), ADOPTION.md (генерируется)
├── components/        сниппеты для Storybook: витрина паттернов на прод-CSS
├── .storybook/        Storybook 8 (html-vite), подключает ssq-site/www/styles/{tokens,app}.css
├── product-plan/      пакет «логика → код»: спеки секций, промпты, инструкции экспорта
├── os.json            манифест истины: пути, гейты, agent contract
└── package.json       tokens:build, tokens:deploy(:site|:platform), lint, storybook, audit
```

Истина движется в одну сторону:

```
значение → tokens/*.json → tokens:build → tokens:deploy → npm run lint → CHANGELOG (semver) → commit
паттерн  → живая страница (эталон patterns.md) → сниппет в components/ → Storybook
```

Артефакты (сгенерированный `tokens.css` в `build/`, разложенные копии в `styles/`, `ADOPTION.md`) не правятся
руками: их перезаписывает сборка или линтер.

## Как делится между сайтом и платформой

| Слой | Общий | Сайт | Платформа |
|---|---|---|---|
| Значения | `tokens/*.json` | — | — |
| Выкладка | — | `tokens:deploy:site` → [ssq-site/www/styles/tokens.css](../ssq-site/www/styles/tokens.css) | `tokens:deploy:platform` → [ssq-platform/packages/ui/tokens.css](../ssq-platform/packages/ui/tokens.css) |
| Потребитель | — | статические страницы `ssq-site/www` (класс-слой [app.css](../ssq-site/www/styles/app.css)) | кабинет: `ui/tokens.css` в [main.tsx](../ssq-platform/apps/admin/src/main.tsx), раскладка — [styles.css](../ssq-platform/apps/admin/src/styles.css) |
| Гейты | `lint-tokens` (источник ↔ артефакты), `lint-visual` (хардкод) | `lint-parity`, `lint-anatomy`, `lint-adoption` — контракт HTML-страниц | пока нет: гейт хардкода для `apps/**/*.{css,tsx}` — отдельная задача |
| Процесс | — | `product-plan` (спеки секций, экспорт в HTML) | `packages/ui` — переиспользуемые компоненты на тех же токенах |

Правило границы: общее — только значения и их выкладка; всё, что проверяет
разметку конкретного продукта, живёт в гейтах этого продукта. Новая платформенная
проверка добавляется как отдельный линтер и не меняет сайтовые.

## Быстрый старт

```bash
cd design-os
npm install                # style-dictionary 5 + storybook 8.6.19 (dev-only, ~200 МБ)
npm run tokens:build       # DTCG → build/tokens.css
npm run tokens:deploy      # → ssq-site/www/styles/tokens.css и ssq-platform/packages/ui/tokens.css
npm run lint               # 5 гейтов; красный = правь источники, не артефакты
npm run storybook          # витрина сниппетов на прод-CSS — localhost:6006
```

CI: шаг «Design OS — токены и линтеры» в [ci-site.yml](../.github/workflows/ci-site.yml)
пересобирает токены и падает, если [ssq-site/www/styles/tokens.css](../ssq-site/www/styles/tokens.css) или
[ssq-platform/packages/ui/tokens.css](../ssq-platform/packages/ui/tokens.css) отстают от DTCG-источника.

## Что здесь работает, а что — вхолостую

| Часть | Статус |
|---|---|
| Токен-пайплайн (DTCG → Style Dictionary → tokens.css → оба продукта) | работает |
| Гейты lint-tokens / lint-visual / lint-parity / lint-adoption / lint-anatomy | работают |
| adoption-метрика → governance/ADOPTION.md | генерируется |
| os.json (манифест истины для агентов) | работает |
| Storybook 8 (html-vite) со сниппетами prod-CSS | работает |
| GOVERNANCE.md / semver (CHANGELOG.md) | `educational` — при одном владельце формализация работает вхолостую |
| Сниппеты в components/ | витрина; истина — живые страницы |

## Манифест для агентов

[os.json](os.json) — машиночитаемая истина: пути, гейты, agent contract,
forbidden-паттерны. Валидируется lint-tokens ([lints/lint-tokens.py](lints/lint-tokens.py)) при каждом прогоне.
