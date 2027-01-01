# Testing Patterns

> Снапшот карты (2026-12-17); Astro-версия (2026-10-27, vitest/Playwright-наборы) — в
> git-истории файла. Текущий контракт — [docs/common/qa.md](../../docs/common/qa.md) и
> [ADR-008](../../docs/adr/site/adr008-quality-gates.md).

## Автоматические гейты (пять линтеров Design OS, python stdlib)

Запуск: `cd design-os && npm run lint` (вход — [design-os/README.md](../../design-os/README.md)):

1. `lint-tokens` — синхрон DTCG ↔ сгенерированного `tokens.css`, идемпотентность, манифест `os.json`
2. `lint-visual` — запрет хардкода цветов в HTML
3. `lint-parity` — хедер/футер одинаковы на 16 страницах
4. `lint-adoption` — покрытие токенов → `ADOPTION.md`
5. `lint-anatomy` — контракт структуры страниц

## Ручной слой

- [docs/common/qa.md](../../docs/common/qa.md) — глобальные проверки каждой итерации + чек-лист «Форма» (honeypot, consent, rate-limit, 400/502, прод-smoke Telegram) + 152-ФЗ + доступность.
- [docs/common/test-case.md](../../docs/common/test-case.md) — приёмочные сценарии «что увидеть глазами» (16 страниц).
- claude-security:scan — перед каждым релизом; CONFIRMED-находки = блокер выката.

## Playwright MCP (UI-приёмка)

- Сценарии: отсутствие h-скролла на ~400px, навигация по страницам, error-ветка формы,
  FAQ-аккордеон, скриншоты финальной приёмки.
- Правило: ручная проверка «увидеть глазами» остаётся за владельцем по скриншотам,
  а не по живому сайту.
- Инструментарий — скилл webapp-testing (`.claude/skills/webapp-testing/`).

## Unit-тесты формы

Функциональные тесты обработчика — [`ssq-site/tests/contact.test.cjs`](../../ssq-site/tests/contact.test.cjs):
запуск `node ssq-site/tests/contact.test.cjs`, гоняются в CI ([`.github/workflows/ci-site.yml`](../../.github/workflows/ci-site.yml)).
Покрывают honeypot, валидацию полей, rate-limit, Origin-гейт, доставку в контур и резерв Telegram;
сеть не нужна — мок Telegram API поднимается на свободном порту через `TELEGRAM_API_BASE`.
Ручной чек-лист «Форма» в [docs/common/qa.md](../../docs/common/qa.md) дополняет тесты, не заменяя их.

## Что не автоматизировано

- Прод-доставка заявок — только прод-smoke владельцем с реального устройства.
- Смысловые расхождения контактов между страницами (lint-parity ловит только разметку).
- Deploy-гейты — держатся скиллом ssq-deploy-beget, не тестом.
