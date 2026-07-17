# Meloan release checklist

## 1. Локальная проверка

```bash
git status -sb
git fetch origin --prune
git rev-parse HEAD
git rev-parse origin/main
npm ci
npm run check
npm run test
npm run build
```

До появления test harness обязательный минимум:

```bash
npm ci
npm run check
npm run build
```

## 2. Read-only VPS audit

```bash
hostname
systemctl status meloan --no-pager
systemctl cat meloan
git -C /var/www/meloan status -sb
git -C /var/www/meloan remote -v
git -C /var/www/meloan rev-parse HEAD
curl -fsSIL https://meloan.ru/
curl -fsSIL https://fullfridge.ru/
```

Не выводить содержимое `.env.production`.

## 3. Backup

На VPS получить `DATABASE_URL` внутри защищённой root-сессии, не печатая значение в терминал или журнал:

```bash
set -a
. /var/www/meloan/.env.production
set +a
install -d -m 700 /var/backups/meloan
BACKUP_TS="$(date +%F-%H%M%S)"
pg_dump "$DATABASE_URL" --format=custom --file="/var/backups/meloan/db-$BACKUP_TS.dump"
tar -C /var/www -czf "/var/backups/meloan/app-$BACKUP_TS.tgz" meloan
sha256sum "/var/backups/meloan/db-$BACKUP_TS.dump" "/var/backups/meloan/app-$BACKUP_TS.tgz"
```

Проверка DB backup:

```bash
pg_restore --list "/var/backups/meloan/db-$BACKUP_TS.dump" >/dev/null
```

## 3.1. Blocking staging lifecycle

До production deploy поднять подтверждённый commit на отдельной staging-БД с теми же migrations. На staging выполнить реальными HTTP-запросами и browser session:

```text
lender login → profile → quote → create → invitation
→ borrower acceptance → disbursement → receipt
→ normal payment → reduce_term → reduce_payment → closure
```

Зафиксировать test loan ID и проверить SQL-инварианты: статусы, current version, document snapshots, consents, disbursement, три confirmed payment requests, schedule versions, нулевой остаток и immutable timeline.

Если отдельная staging-БД, корректные secrets или полностью применённые migrations отсутствуют, production rollout заблокирован. Mocked Playwright и unit/integration tests не заменяют этот шаг.

## 4. Deploy

Deploy выполняется только из подтверждённого commit SHA:

```bash
cd /var/www/meloan
git fetch origin --prune
git checkout main
git pull --ff-only origin main
npm ci
npm run check
npm run build
systemctl restart meloan
```

Миграции запускаются отдельным подтверждённым шагом после backup и до restart. Нельзя использовать `db:push` в production без просмотра SQL diff.

## 5. Smoke checks

```bash
systemctl status meloan --no-pager
journalctl -u meloan --since "10 minutes ago" --no-pager
curl -fsSIL https://meloan.ru/
curl -fsSL https://meloan.ru/manifest.json
curl -fsSIL https://fullfridge.ru/
```

Ручные проверки:

- публичная главная;
- Яндекс ID;
- dashboard кредитора;
- открытие существующего займа;
- borrower invite;
- просмотр графика;
- PWA manifest и icons.

Не создавать тестовый платёж или новый production-займ без отдельного согласования.

## 6. Rollback triggers

Откат обязателен, если:

- service не стартует;
- `/api/auth/user` возвращает 500;
- существующий займ не открывается;
- расчёт или график существующего займа изменился без операции пользователя;
- meloan.ru возвращает не 200;
- fullfridge.ru перестал возвращать 200;
- миграция потеряла или преобразовала production-данные не по плану.

## 7. Application rollback

```bash
systemctl stop meloan
mv /var/www/meloan "/var/www/meloan-failed-$(date +%F-%H%M%S)"
tar -C /var/www -xzf "/var/backups/meloan/app-<approved-backup-timestamp>.tgz"
chown -R www-data:www-data /var/www/meloan
systemctl start meloan
curl -fsSIL https://meloan.ru/
curl -fsSIL https://fullfridge.ru/
```

`<approved-backup-timestamp>` заменяется оператором на timestamp, зафиксированный в release record до начала deploy.

## 8. Database rollback

Database restore выполняется только после остановки приложения и отдельного подтверждения:

```bash
systemctl stop meloan
set -a
. /var/www/meloan/.env.production
set +a
pg_restore --clean --if-exists --no-owner --dbname="$DATABASE_URL" "/var/backups/meloan/db-<approved-backup-timestamp>.dump"
systemctl start meloan
```

После restore проверить SQL-инварианты, существующие займы и `/api/loans/by-phone/<controlled-test-phone>` только на заранее согласованной тестовой записи.
