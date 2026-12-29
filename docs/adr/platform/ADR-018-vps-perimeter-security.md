# ADR-018: Защита периметра VPS — заголовки кабинета, SSH, ограничения доступа

- **Статус**: Accepted
- **Дата**: 2026-12-30
- **Связано**: [ADR-017](ADR-017-vps-docker-deploy.md) (хостинг контура), [ADR-014](ADR-014-operational-monolith.md), [ADR-007](../site/ADR-007-agent-permissions.md) (секреты вне git)

## Контекст

Аудит 2026-12-30 (Ubuntu 26.04, `31.128.47.93`, контур за Caddy) показал: базовая защита на месте — root-вход закрыт, пароли выключены, ufw default deny, порты `api`/`postgres` не публикуются, контейнеры без `privileged` и host-сети, секреты `640 root:deploy`, 0 пакетов к обновлению. При этом статика кабинета отдавалась **без единого security-заголовка** (HSTS, CSP, `X-Frame-Options` отсутствовали: helmet работает только внутри API), а sshd разрешал `X11Forwarding`, `AllowTcpForwarding`, `AllowAgentForwarding` при том, что ни одно из этих перенаправлений не используется.

## Решение

1. **Единственная точка входа — Caddy** (80/443), TLS Let's Encrypt. `api` и `postgres` наружу не публикуются; DNAT есть только на 80/443 (`iptables -t nat -L DOCKER`).
2. **Заголовки безопасности статики кабинета — в Caddy**, обработчик `/v1` их не получает: `Strict-Transport-Security`, `Content-Security-Policy` (`default-src 'self'`, `frame-ancestors 'none'`), `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `Permissions-Policy`. Причина: helmet в API и Caddy в статике — разные источники, дублировать HSTS нельзя (проверяется: на `/v1` заголовок один).
3. **SSH**: `PermitRootLogin no`, `PasswordAuthentication no`, `KbdInteractiveAuthentication no`; `X11Forwarding no`, `AllowTcpForwarding no`, `AllowAgentForwarding no`, `PermitTunnel no` (drop-in `00-ssq-hardening.conf` — сортируется раньше провайдерского `50-cloud-init.conf`). Ключ админа — с `no-port-forwarding,no-agent-forwarding,no-x11-forwarding`, ключ CI — `command=/opt/ssq/bin/deploy,restrict`.
4. **Пользователи и привилегии**: `ubuntu` с `NOPASSWD:ALL` — наследие образа провайдера, принято; `deploy` в группе `docker` (эквивалент root по возможностям) компенсируется тем, что его ключ умеет только вызвать скрипт деплоя.
5. **Сеть и перебор**: ufw `default deny incoming`, открыты 22/80/443; fail2ban на sshd (5 попыток → бан 1 час, банит все порты). Важно помнить: Docker публикует порты через собственные правила iptables **в обход ufw** — новый `ports:` в compose становится доступен снаружи независимо от firewall.
6. **Приложение**: `/docs` и схема OpenAPI закрыты в production (`DOCS_ENABLED=false`), rate-limit 10/мин на `POST /v1/leads` и `/v1/auth/login` (перебор даёт `429`), `trustProxy` доверяет только Caddy (подмена `X-Forwarded-For` снаружи игнорируется), пароли — scrypt, ответ логина не различает «нет пользователя» и «неверный пароль».
7. **Принятые риски** (осознанно, не закрываются): `beget-agent` под root (агент провайдера, управление VPS); сидовые учётки `@ssq.test` активны до конца разработки (решение владельца 2026-12-30); offsite-бэкап не настроен ([ADR-017](ADR-017-vps-docker-deploy.md), долг 1).

## Последствия

- Проверено командами: `curl -I https://admin.smart-square.ru/` отдаёт все шесть заголовков; `sshd -T` — `no` для трёх видов forwarding; `ss -lntup` — снаружи только 22/80/443; вход по ключу после ужесточения работает.
- CSP не ломает SPA: страница входа открывается, в консоли единственная ошибка — ожидаемый `401` от `/v1/auth/refresh` до входа.
- Открытые решения (нужен владелец): ограничение доступа к кабинету по IP или basic-auth; внешний мониторинг доступности; отключение сидовых учёток на финальной приёмке.
- Технический долг переноса заголовков/конфигов: `infra/*` на сервере — копии, изменения требуют установки вручную и пересоздания `caddy` (см. [ADR-017](ADR-017-vps-docker-deploy.md)).
