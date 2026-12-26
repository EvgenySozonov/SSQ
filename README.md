# ssq-platform — операционный контур «Умного квадрата»

Модульный монолит (API), внутренний кабинет и ЛК клиента. Решения — в репозитории сайта:
`SSQ-site/docs/adr/platform/` (ADR-014, ADR-015), проектный документ — `SSQ-site/docs/platform/specs/`.

## Запуск

```bash
npm install
docker compose -f infra/docker-compose.yml up -d
cp .env.example .env      # заполнить JWT_SECRET; .env переопределяет окружение оболочки
npm run dev:api           # http://localhost:3000, Swagger — /docs
```

Тесты: `npm test`. Миграции применяются при старте API, сид — `npm run seed -w apps/api`.
