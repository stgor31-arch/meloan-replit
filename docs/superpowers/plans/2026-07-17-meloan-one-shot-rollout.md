# Meloan one-shot rollout implementation plan

## Acceptance hook

Если завершённый этап требует только приёмки владельцем, отсутствие ответа в
течение 30 секунд означает автоматическую приёмку и переход к следующему этапу.
Правило не расширяет согласованный объём работ и не применяется при новом риске
для production, разрушительном действии или необходимости новых полномочий.

## Task 1: Закрыть migration blockers — complete

- Добавить tested migration runner и `db:migrate`.
- Исправить порядок `loan_events` и migration compatibility.
- Добавить безопасный `pending → draft` data migration.
- Добавить idempotent legal document seed и тесты content/hash/status.
- Добавить explicit loopback staging cookie override с production-secure default.
- Запустить TypeScript, Vitest, build и E2E; выполнить независимый review; commit.

## Task 2: Подготовить release records — complete

- Создать `docs/operations/releases/release-a.md` … `release-f.md`.
- Записать logical SHA ranges, migrations, backup/staging/prod evidence, smoke, rollback и result.
- Зафиксировать one-shot candidate SHA.

## Task 3: Staging на VPS — complete

- Read-only preflight обоих сайтов и сервисов.
- Создать verified production backup.
- Восстановить backup в отдельную `meloan_staging`.
- Развернуть candidate в `/var/www/meloan-staging`, loopback `5001`.
- Выполнить migrations, legal seed, real API/browser lifecycle и SQL invariants.
- Удалить тестовые данные только вместе со staging DB, не из production.

## Task 4: Production rollout — complete

- Повторить fresh backup и invariants.
- Доставить exact candidate SHA из GitHub.
- `npm ci`, check, test, build.
- `db:migrate`, legal seed, restart only Meloan.
- Проверить Meloan, FullFridge, manifest, headers, auth, existing loan и journal.
- Заполнить release records фактическими результатами и commit.
