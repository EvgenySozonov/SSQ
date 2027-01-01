---
title: "Удалён ingest-снимок планирования: реестры живут в ADR и REQUIREMENTS, а не в артефактах GSD"
author: EvgenySozonov
date: 2027-01-01
branch: main
cost: { minutes: 65, tokens: 4754065 }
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
  - README.md
  - docs/site/specs/spec001-ssq-site-stack-design.md
  - ".planning/ROADMAP.md"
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
Владелец (2026-01-01): архивный Astro-план (`.planning/archive/plans/ssq-site-implementation-plan.md`,
1271 строка, task-level разбор 12 задач) удалён; ссылки на него убраны из README (таблица
документации) и из спеки стека §10. Остаётся `.planning/ROADMAP.md` как единственный порядок
реализации. Критерий тот же, что для intel-снимка: не источник истины — удалить, а не «пометить
историческим».
Проверять цены и цифры на страницах отдельным шагом перед сдачей: ни один автоматический гейт
их не ловит. Решение владельца D-01 (цены «по смете») висело невыполненным с 2026-12-19 по
2027-01-02, хотя главная переделывалась минимум семь раз.
Смок формы на проде принимается только по факту сообщения в Telegram или заявки в кабинете
контура. Ответ функции `{"ok":true}` означает «принято и доставлено куда-то», но канал не
называет, поэтому «200 ok» доказательством доставки не является.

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
Хранить архив как «историю почему так» — отклонено: специфику стека он уже не описывает
(Astro → статика ADR-003, CGI → функция Vercel ADR-013/016, Beget → Vercel ADR-012, React
отложен ADR-009), пути внутри битые, а ссылки на него дважды приходилось чинить ради линтера
(коммиты 75a6b2e, 263eb98). Инварианты, которые в нём были живыми (иерархия услуг, «по смете»
вместо «0 ₽», honeypot/таймаут формы), уже живут в test-case.md и ADR-004.
Полагаться на page-audit и линтеры Design OS — отклонено фактом: page-audit проверяет контраст,
скролл, alt, дубли id, порядок заголовков; линтеры — токены, паритет хедера/футера, adoption,
структуру. Ни один не смотрит на цену, обещание и цифру в тексте. Скриншоты тоже не помогали —
их снимали каждый раз, а цена оставалась (теперь скриншоты вообще не снимаются, см. запись
2027-01-02).
Считать `200 {"ok":true}` подтверждением доставки в контур — отклонено: при отказе API контура
функция уходит в резервный Telegram и возвращает тот же ответ; различить каналы снаружи нельзя.
Проверять через переменные окружения прода — доступа к панели Vercel у агента нет, только
дашборд владельца или логи функций.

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
Перед удалением любого архивного дока проверять входящие ссылки: README-таблица документации
и `docs/site/specs/*` ссылаются на архивы чаще, чем кажется; после удаления прогонять
`node .claude/helpers/md-link-check.cjs $(git ls-files '*.md')` — бэктик-рефы на исчезнувшие
файлы чекер не подсвечивает, поэтому они могут остаться в текстах незамеченными.

- удалено: `.planning/archive/plans/ssq-site-implementation-plan.md`, пустые `.planning/archive/{plans,}` 
- правки: `README.md` (строка таблицы документации), `docs/site/specs/spec001-ssq-site-stack-design.md` §10
- восстановить при нужде: `git show 9b0a160:.planning/archive/plans/ssq-site-implementation-plan.md`
Искать по всем страницам регуляркой с учётом неразрывных пробелов: цифры записаны как
«от 12 000 ₽» с \u00a0/\u202f, простой grep «от [0-9]» находит только часть вхождений.
Сверка «цены/обещания ↔ docs/site/content/strategy.md» — ручной пункт отчёта.

- ssq-site/www/index.html — 6 строк `<b>от … ₽</b>` в price-row + строка под hero «Разводка электрики от 1 800 ₽»
- поиск: node -e с регэкспом /от[\s\u00a0\u202f]*[0-9][0-9\s\u00a0\u202f]*₽/g по ssq-site/www/**
- решение: .planning/phases/02-site-premialnaya-glavnaya/02-CONTEXT.md (D-01), правило — docs/site/content/strategy.md
Смок расходует rate-limit: 5 заявок / 10 минут на инстанс функции (в памяти, не в общем хранилище).
После смока тестовую заявку надо помечать в канале, чтобы не попала в статистику лидов.
Проверено 2027-01-02: валидная заявка — 200 и сообщение в Telegram; без телефона — 400; чужой
Origin — 403; honeypot — 200 без доставки.

- эндпоинт: POST https://www.smart-square.ru/api/contact, заголовок Origin: https://www.smart-square.ru
- тело: {"name","phone","comment","source","agree","website"} (website — honeypot)
- возврат: ssq-site/www/api/contact.js — reply(res, 200, { ok: true }) на обоих каналах
- запись в доках: docs/common/memory.md (2027-01-02), .planning/ROADMAP.md Phase 4 SC-3
