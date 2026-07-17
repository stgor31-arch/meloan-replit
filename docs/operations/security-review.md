# Meloan security review

Дата проверки: 2026-07-17

Область: ветка `codex/meloan-full-upgrade`, веб-клиент, API, session auth, borrower invitations и PWA lifecycle.
Ограничение: это инженерная release-проверка, а не независимый pentest или юридическая экспертиза.

## Реализованные защиты

### Сессия и запросы

- Session cookie имеет `httpOnly`, `secure`, `sameSite=lax` и недельный срок жизни.
- Express доверяет только первому reverse proxy, поэтому HTTPS origin корректно определяется за nginx.
- Изменяющие API-запросы с cookie принимаются только с того же origin по `Origin` или `Referer`.
- OAuth/Telegram login пересоздаёт session identifier перед установкой авторизованной сессии.
- API-ответы получают `X-Request-Id`; внешний request id принимается только в безопасном ограниченном формате.
- Logout выполняется только POST-запросом под same-origin policy; GET больше не изменяет session state.

### Доступ к данным займа

- Операции кредитора требуют session auth и сверяют владельца профиля с `loan.lenderProfileId`.
- Доступ заёмщика хранится в серверной сессии, привязан к конкретному займу и приглашению.
- До принятия условий grant действителен только пока приглашение активно; после принятия он повышается до loan-scoped grant.
- Просмотр займа, dashboard, платежи, timeline, документы, выдача и расхождения используют owner/grant-проверки.
- Старый публичный поиск займа по телефону закрыт; резервный вход требует телефон и шестизначный код приглашения.

### Приглашения и перебор кода

- Полный token генерируется криптографически и хранится только как hash.
- Короткий код хранится как peppered hash; production обязан задать `INVITATION_CODE_PEPPER` или сильный `SESSION_SECRET`.
- Lookup по телефону и коду ограничен пятью попытками за 15 минут на комбинацию IP и телефона.
- Production limiter хранится в PostgreSQL и сериализует конкурентные попытки advisory lock.
- Ошибки неизвестного, истёкшего и отозванного приглашения не раскрывают данные займа.

### Логи и browser hardening

- API logger пишет только request id, метод, шаблон route, status и duration; фактические invitation tokens/IDs, response body и персональные данные не журналируются.
- OAuth failures журналируют только provider/stage/status без token response body, credential objects и raw exceptions.
- Необработанные ошибки 5xx возвращают нейтральное сообщение без stack trace и исходного текста исключения.
- Включены `nosniff`, `DENY` для frame, referrer policy, permissions policy и COOP.
- В production включаются HSTS и CSP; API в service worker всегда network-only и не попадает в Cache Storage.
- Обновление service worker активируется только по действию пользователя, без принудительного перезапуска финансового сценария.

## Автоматические проверки

```bash
npm run check
npm run test
npm run build
npm run test:e2e
```

Точечные regression tests покрывают:

- security headers и same-origin mutation policy;
- отсутствие response secrets в API-логах;
- session-scoped borrower access и отзыв приглашения;
- rate limit lookup-кода;
- ownership для документов, платежей, lifecycle и notifications;
- idempotent acceptance, payment confirmation и loan closure;
- отсутствие API cache в service worker.

## Обязательные production-проверки

Перед deploy:

1. Убедиться, что заданы уникальные сильные `SESSION_SECRET` и `INVITATION_CODE_PEPPER`.
2. Проверить права и ротацию `DATABASE_URL`, OAuth, Telegram и VAPID secrets; не выводить их в terminal/log artifacts.
3. Просмотреть итоговый CSP в браузере без violation для OAuth, Telegram widget, fonts и API.
4. Проверить, что nginx передаёт корректные `Host` и `X-Forwarded-Proto`, а приложение недоступно напрямую извне в обход proxy.
5. Выполнить backup БД и review SQL migrations; не применять `db:push` вслепую.
6. Проверить logout, истечение сессии, revoked invite и параллельное повторное подтверждение платежа.
7. Просмотреть production journal: в нём не должно быть passport, телефона, token, short code, payment payload или документов.

## Остаточные риски

- CSP оставляет `style-src 'unsafe-inline'`, широкие `img-src https:` и `connect-src https:` для совместимости. После наблюдения production violation их следует сузить до конкретных origins.
- Same-origin проверка защищает cookie-backed mutations; webhook/API-интеграции без cookie должны иметь собственную подпись или token auth.
- Telegram auth проверяет подпись и возраст payload, но отдельный endpoint rate limit пока не заменяет защиту на уровне reverse proxy/WAF.
- Browser E2E содержит один stateful сквозной UI-сценарий, но использует mocked API. Server authorization и транзакции проверяются отдельными integration/unit tests; перед релизом обязателен blocking staging smoke с реальным сервером и отдельной тестовой БД.
- Реальные платежи не подключены по принятому scope; интерфейс тарифов только фиксирует интерес и не принимает платёжные данные.
