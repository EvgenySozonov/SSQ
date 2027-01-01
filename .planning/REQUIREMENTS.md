# Requirements: SSQ-site

Источник: [docs/common/product.md](../docs/common/product.md) (PRD, high). Всего v1-требований: 6. Конкурирующих вариантов приёмки нет.
Актуальный каркас — статический HTML в `ssq-site/www/` без сборки ([ADR-003](../docs/adr/site/adr003-static-website-no-build.md)); acceptances под Astro-автогенерацию заменены, помечены датой.

## REQ-multipage-site
- **Description:** Полнофункциональный многостраничный сайт «Умный квадрат» — услуги разработки умных домов и электромонтажа. Действующий состав: главная, обзор услуг, два направления, девять страниц услуг, контакты, политика ПДн, портфолио (вне навигации, noindex). Цены/о компании/блог/калькулятор — будущие маршруты.
- **Acceptance:** Все маршруты из карты (README секция «Карта URL↔файл») существуют (16 HTML) и связаны между собой: внутренние ссылки ведут только на существующие файлы. (Superseded, 2026-12-09: «собирается `astro build`; Lighthouse ≥ 90» — автогенерации в текущем каркасе нет.)
- **Scope:** сайт целиком, первый релиз.
- **Phase:** Phase 3.

## REQ-premium-positioning
- **Description:** Премиальное позиционирование — дизайн и кейсы продают вместо скидок; аудитория с чеком от сотен тысяч ₽ (владельцы квартир/домов в ремонте/новостройке, Москва и МО). Поведение: сначала работы и цены, затем контакт; лёгкий вход «бесплатный выезд». Тема — AYOCIN ([ADR-005](../docs/adr/site/adr005-design-system-ayocin.md)).
- **Acceptance:** нет в источнике (приёмка — через структуру главной, честный копирайтинг и дизайн-токены AYOCIN). (Superseded, 2026-12-01: приёмка через «Ночную медь». )
- **Scope:** позиционирование, аудитория.
- **Phase:** Phase 2.

## REQ-leads-telegram-form
- **Description:** Заявки — главный KPI: сообщения с формы → Telegram, звонки, повторные визиты. CTA первого экрана — «Бесплатный выезд для замера». Форма → [`ssq-site/www/api/contact.js`](../ssq-site/www/api/contact.js) (функция Vercel → API контура, резерв — Telegram; [ADR-016](../docs/adr/site/adr016-site-form-proxy-to-api.md)); позже — CRM заменой тела эндпоинта контура (адаптер).
- **Acceptance:** Форма доставляет заявку на проде: `POST /v1/leads` контура (основной канал, [ADR-016](../docs/adr/site/adr016-site-form-proxy-to-api.md)), при отказе — Telegram; прод-smoke владельцем.
- **Scope:** конверсия, форма заявки.
- **Phase:** Phase 4.

## REQ-services-lines-hierarchy
- **Description:** Услуги сгруппированы по направлениям; каждое направление — раздел с посадочной (`/services/elektromontazh/`, `/services/umniy-dom/`). Направления и услуги — отдельные HTML-страницы; статья-обоснование — место блога.
- **Acceptance:** Посадочные обоих направлений и все их страницы услуг существуют и связаны: `/services/` → направления → услуги; общие хедер/футер без расхождений (lint-parity). (Superseded, 2026-12-09: «каркас строит направления циклом по `lines.json`» — JSON-автогенерации в текущем каркасе нет.)
- **Scope:** структура услуг, роутинг.
- **Phase:** Phase 1.

## REQ-growth-extensibility
- **Description:** Рост вместе с компанией: новое направление (например, «Солнечные панели») добавляется документированным ручным процессом — новые HTML-страницы в `ssq-site/www/services/` по образцу существующих, карточка на `/services/`, общий хедер/футер синхронно.
- **Acceptance:** процедура добавления направления описана в скилле [.claude/skills/ssq-add-service-content/SKILL.md](../.claude/skills/ssq-add-service-content/SKILL.md) и воспроизводима без правок «каркаса» (его нет — правки файла = правки сайта). (Superseded, 2026-12-09: «новая запись в `lines.json`, каркас строит раздел автоматически».)
- **Scope:** расширяемость каркаса.
- **Phase:** Phase 1.

## REQ-pdn-consent-152fz
- **Description:** Согласие на обработку персональных данных (чекбокс + политика на `/legal/privacy/` с реквизитами оператора-ИП) — обязательное требование 152-ФЗ до выката формы.
- **Acceptance:** нет в PRD; контракты проверки — [docs/common/security-checklist.md](../docs/common/security-checklist.md), [docs/common/qa.md](../docs/common/qa.md).
- **Scope:** правовые требования.
- **Phase:** Phase 4.

## Вне v1 (будущие фазы, без v1-REQ)

- Фаза 5 (v1.1): фото объектов и «живой» hero (съёмка — владелец).
- Фаза 6 (v1.1): блог — контент; до каркаса блога — новый ADR (сборка или струкура вручную).
- Фаза 7 (v1.1+): калькулятор и фильтр портфолио — без React-инфраструктуры (DEC-react-deferred).

## Traceability

| Requirement | Phase | Status |
|-------------|-------|--------|
| REQ-multipage-site | Phase 3 | Acceptance выполнен (16 страниц, битых внутренних ссылок нет; проверка 2027-01-01); фаза 3 открыта на `/pricing/`, `/about/`, 404 |
| REQ-premium-positioning | Phase 2 | Частично: главная переработана; цены «от … ₽» не сняты (D-01 в [02-CONTEXT](phases/02-site-premialnaya-glavnaya/02-CONTEXT.md)) |
| REQ-leads-telegram-form | Phase 4 | Pending |
| REQ-services-lines-hierarchy | Phase 1 | Done — UAT 4/4 pass, 2026-12-22 ([01-UAT](phases/01-site-dannye-i-karkas-uslug/01-UAT.md)) |
| REQ-growth-extensibility | Phase 1 | Done — процедура в скилле ssq-add-service-content, контрольный прогон 01-07 |
| REQ-pdn-consent-152fz | Phase 4 | Pending |

Покрытие: 6/6 v1-требований, сирот и дублей нет. Реализация Phase 1 в Astro-каркасе (планы 01-01…01-03) снята вместе с каркасом ([ADR-003](../docs/adr/site/adr003-static-website-no-build.md)); перепланирование исполнено планами 01-04…01-08, UAT пройден владельцем 2026-12-22 (4/4).
