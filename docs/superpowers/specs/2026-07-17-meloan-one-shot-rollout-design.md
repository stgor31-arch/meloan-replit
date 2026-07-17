# Meloan one-shot production rollout design

## Правило приёмки

Завершённый этап автоматически принимается через 30 секунд без ответа владельца,
если требуется только подтверждение результата. Новый production-риск,
разрушительное действие или расширение объёма по-прежнему требуют явного решения.

## Решение

Полный upgrade выкатывается одним подтверждённым SHA после проверки на отдельной копии production-БД. Исторические релизы A–F остаются логическими контрольными точками, но production не запускает промежуточные несовместимые SHA.

## Ограничения

- `meloan.ru` и `fullfridge.ru` работают на одном VPS; изменяется только Meloan.
- Реальные платежи не подключаются.
- Юридические документы публикуются как тестовые версии с сохранённой в тексте пометкой о необходимости проверки российским юристом.
- Existing production loan, schedule и payments не должны измениться по суммам или истории.
- Любая миграция выполняется только через tracked ledger после проверенного backup.

## Compatibility patch

1. Добавить `db:migrate`: advisory lock, `schema_migrations`, SHA-256 checksum, один transaction на migration, отказ при checksum drift.
2. Создать `loan_events` до кода приглашений/acceptance и сделать последующую миграцию совместимой.
3. Перевести только `pending` loans в `draft`; production loan со статусом `active` не затрагивается.
4. Добавить идемпотентный seed восьми юридических Markdown-документов в `document_versions` как `published` test versions. Рабочая пометка остаётся частью snapshot/content hash.
5. Разрешить insecure session cookie только при явном `SESSION_COOKIE_SECURE=false` для loopback staging; production default всегда secure.

## Staging

- Создать отдельную БД `meloan_staging` из production backup на том же VPS.
- Развернуть candidate в `/var/www/meloan-staging`, слушать только `127.0.0.1:5001`.
- Применить все migrations и legal seed.
- Через SSH tunnel выполнить browser/API lifecycle: lender auth, profile, quote, create, invitation, borrower acceptance, disbursement, receipt, normal payment, `reduce_term`, `reduce_payment`, closure.
- Проверить SQL-инварианты и отсутствие изменений production-БД.

## Production

1. Создать и проверить DB dump и app archive.
2. Зафиксировать row counts и existing-loan financial snapshot.
3. Получить exact SHA из GitHub, `npm ci`, check/test/build.
4. Применить migrations и legal seed.
5. Перезапустить только `meloan.service`.
6. Проверить service, root, manifest, auth non-500, security headers, journal, existing loan и `fullfridge.ru`.

## Rollback

- До миграций: deployment отменяется без изменения production.
- После additive migration, но до restart: остановиться и оценить backup; не применять down SQL.
- При ошибке приложения: вернуть app archive/предыдущий SHA.
- При изменении финансовых данных, утечке или несовместимости: остановить Meloan и восстановить DB dump и приложение после проверки backup.
