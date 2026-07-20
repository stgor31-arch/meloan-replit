# Release G — canonical OAuth, durable invitations, and story onboarding

## Candidate and scope

- Status: deployed to production on 2026-07-20; automated server gates and the Yandex OAuth round trip passed. Invitation issuance was not repeated against the only real production loan because doing so would revoke its existing invitation.
- Logical range: `511e0bc0f929b2beef3c1c2175da1294a15edc34..2e13f358ec7a5ca2387be04014695ef2029b4d25` (`511e0bc..2e13f35`, 18 commits).
- Candidate SHA: `2e13f358ec7a5ca2387be04014695ef2029b4d25`.
- Reviewed runtime artifact: `/tmp/meloan-2e13f35.tar.gz`, exactly `24,424,564` bytes.
- Reviewed runtime artifact SHA-256: `27d066767f1e5300e4cfbbf75ce31ffe93dbdefe9add467f71c5c4cb48e78a64`.
- Scope: canonical OAuth callback construction, production URL validation, durable borrower-access invitations, deterministic invitation sharing, and mobile story onboarding with first-viewport role CTAs.
- Database change: the thirteenth tracked migration, `migrations/0012_add_invitation_purpose.sql`, adds and backfills the non-null invitation purpose (`agreement | loan_access`), adds the check constraint, and removes the temporary default. It does not rewrite invitation token or short-code hashes.
- Required production environment: `PUBLIC_APP_URL=https://meloan.ru`.
- Exact Yandex Callback URI, including scheme/path and without a trailing slash: `https://meloan.ru/api/auth/yandex/callback`.
- `YANDEX_CLIENT_ID` and `YANDEX_CLIENT_SECRET` must be copied as one pair from the same Yandex application that owns the exact Callback URI. Never print the secret or combine an ID from one application with a secret from another.
- External prerequisite: the Yandex ID application must register that exact Callback URI before Yandex login can be declared fixed.

## Local verification evidence

Run on 2026-07-20 against the candidate SHA above, including the Linux/VPS staging build:

- Full Vitest suite: 58 files passed, 229 tests passed, 0 failed.
- TypeScript: `tsc --noEmit` exited `0` with no diagnostics.
- Production build: exited `0`; Vite transformed 2,305 modules and built both client and server artifacts. The existing large-chunk advisory remained non-failing.
- `git diff --check`: exited `0` with no output.

The managed runner's bare `pnpm` preflight attempted an unrelated interactive `node_modules` purge. The successful, dependency-preserving commands used its bundled Node path and `--config.verifyDepsBeforeRun=warn`:

```bash
/usr/bin/env PATH=/Users/stanislavgorodilov/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin:/Users/stanislavgorodilov/.cache/codex-runtimes/codex-primary-runtime/dependencies/bin/fallback:/usr/bin:/bin pnpm --config.verifyDepsBeforeRun=warn test
/usr/bin/env PATH=/Users/stanislavgorodilov/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin:/Users/stanislavgorodilov/.cache/codex-runtimes/codex-primary-runtime/dependencies/bin/fallback:/usr/bin:/bin pnpm --config.verifyDepsBeforeRun=warn tsc --noEmit
/usr/bin/env PATH=/Users/stanislavgorodilov/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin:/Users/stanislavgorodilov/.cache/codex-runtimes/codex-primary-runtime/dependencies/bin/fallback:/usr/bin:/bin pnpm --config.verifyDepsBeforeRun=warn build
git diff --check
```

The HTTP-route tests and the `tsx` build IPC pipe required local-listener permission in the managed sandbox. They did not connect to production or any external service.

## Reproducible runtime artifact

From the reviewed repository, recreate and verify the exact candidate archive locally:

```bash
cd '/Users/stanislavgorodilov/Documents/New project/meloan-replit/.worktrees/meloan-full-upgrade'
git archive --format=tar.gz --output=/tmp/meloan-2e13f35.tar.gz 2e13f358ec7a5ca2387be04014695ef2029b4d25
test "$(stat -f '%z' /tmp/meloan-2e13f35.tar.gz)" = '24424564'
printf '%s  %s\n' '27d066767f1e5300e4cfbbf75ce31ffe93dbdefe9add467f71c5c4cb48e78a64' '/tmp/meloan-2e13f35.tar.gz' | shasum -a 256 -c -
```

This archive intentionally pins the reviewed runtime candidate `2e13f35`; the following Release G evidence commit changes documentation only.

## Mobile and interaction evidence

The reviewed production-build browser render established the approved heading geometry:

| Viewport | Heading lines | First-viewport evidence |
| --- | ---: | --- |
| `320 px` | 3 | At `320 × 640`, the first `Подробнее` bottom is `436.7 px`; the fixed CTA panel starts at `507 px`, leaving `70.3 px` between them and keeping the CTAs inside the initial viewport. |
| `375 px` | 3 | CTA remains inside the initial viewport. |
| `430 px` | 2 | CTA remains inside the initial viewport. |

The passing interaction suite verifies real snap-offset normalization, horizontal story swipe, independent carousel/dialog state, Escape close with trigger-focus restoration, and keyboard navigation. Invitation tests verify one deterministic returned link and six-digit code, success only after confirmed copy, a destructive error when copy fails, safe Telegram sharing, and single-flight invitation creation. These automated checks do not replace the pending production invitation smoke.

## Production checklist

Run only after the full branch and deploy artifact have been reviewed. Record the real `BACKUP_TS`, artifact checksum, deployed SHA, migration output, and smoke results in this file or the deployment report.

### 1. Read-only preflight and adjacent-service baseline

```bash
systemctl is-active --quiet meloan.service
systemctl is-active --quiet fullfridge.service
FULLFRIDGE_RESTARTS_BEFORE="$(systemctl show fullfridge.service -p NRestarts --value)"
curl -fsS -o /dev/null -w '%{http_code}\n' https://meloan.ru/
curl -fsS -o /dev/null -w '%{http_code}\n' https://fullfridge.ru/
```

Both HTTP results must be `200`. Do not restart or reconfigure Full Fridge.

### 2. Back up and verify PostgreSQL plus the current application

Run inside a protected root session. Do not print `.env.production` or `DATABASE_URL`.

```bash
set -a
. /var/www/meloan/.env.production
set +a
test -n "$DATABASE_URL"
install -d -m 700 /var/backups/meloan
BACKUP_TS="$(date +%F-%H%M%S)"
pg_dump "$DATABASE_URL" --format=custom --file="/var/backups/meloan/db-$BACKUP_TS.dump"
tar -C /var/www -czf "/var/backups/meloan/app-$BACKUP_TS.tgz" meloan
pg_restore --list "/var/backups/meloan/db-$BACKUP_TS.dump" >/dev/null
sha256sum "/var/backups/meloan/db-$BACKUP_TS.dump" "/var/backups/meloan/app-$BACKUP_TS.tgz"
```

Stop if either archive is missing, empty, unverifiable, or its checksum was not recorded.

### 3. Transfer, verify, and build the reviewed artifact in a versioned staging directory

From the local reviewed worktree, transfer only the checksum-pinned archive to the owner-authorized VPS:

```bash
AUTHORIZED_VPS='root@<authorized-vps-host>'
scp /tmp/meloan-2e13f35.tar.gz "$AUTHORIZED_VPS:/tmp/meloan-2e13f35.tar.gz"
```

On the authorized VPS, verify the received bytes before extraction, create a new versioned directory on the same filesystem as `/var/www/meloan`, copy the protected environment file without printing it, enforce the canonical public URL in the copy, and build/test the staged release:

```bash
set -Eeuo pipefail
export PAGER=cat
RELEASE_SHA='2e13f358ec7a5ca2387be04014695ef2029b4d25'
ARTIFACT='/tmp/meloan-2e13f35.tar.gz'
EXPECTED_SHA256='27d066767f1e5300e4cfbbf75ce31ffe93dbdefe9add467f71c5c4cb48e78a64'
STAGING_DIR="/var/www/meloan-releases/$RELEASE_SHA"
systemctl is-active --quiet meloan.service
test "$(curl -fsS -o /dev/null -w '%{http_code}' https://meloan.ru/)" = '200'
test "$(stat -c '%s' "$ARTIFACT")" = '24424564'
printf '%s  %s\n' "$EXPECTED_SHA256" "$ARTIFACT" | sha256sum -c -
test ! -e "$STAGING_DIR"
install -d -m 755 "$STAGING_DIR"
tar -xzf "$ARTIFACT" -C "$STAGING_DIR"
install -o root -g www-data -m 640 /var/www/meloan/.env.production "$STAGING_DIR/.env.production"
if grep -q '^PUBLIC_APP_URL=' "$STAGING_DIR/.env.production"; then
  sed -i 's#^PUBLIC_APP_URL=.*#PUBLIC_APP_URL=https://meloan.ru#' "$STAGING_DIR/.env.production"
else
  printf '%s\n' 'PUBLIC_APP_URL=https://meloan.ru' >> "$STAGING_DIR/.env.production"
fi
grep -qx 'PUBLIC_APP_URL=https://meloan.ru' "$STAGING_DIR/.env.production"
cd "$STAGING_DIR"
npm ci
npm run check
# The repository unit test imports the production repository module, whose
# module-level pool requires a syntactically valid URL. Tests inject a fake
# database and must not receive production credentials.
DATABASE_URL='postgres://test:test@127.0.0.1:1/test' npm test
npm run build
chown -R www-data:www-data "$STAGING_DIR"
systemctl is-active --quiet meloan.service
test "$(curl -fsS -o /dev/null -w '%{http_code}' https://meloan.ru/)" = '200'
```

The current `/var/www/meloan` and `meloan.service` remain in place and serving throughout archive verification, extraction, environment preparation, dependency installation, checks, tests, and build. Do not continue if the size/checksum differs, staging tests or build fail, `.env.production` cannot be copied securely, or either live-service check fails. Before stopping Meloan, confirm the external Yandex application has exactly `https://meloan.ru/api/auth/yandex/callback` registered.

### 4. Stop only Meloan, apply migration `0012`, and perform a controlled stopped-service switch

Run this block as one root shell after recording the verified `BACKUP_TS`. `set -Eeuo pipefail` makes every failed gate a hard stop. The recovery handler restarts the unchanged application when the migration has not been applied. Once migration `0012` has been applied, any failure restores the previous application path but deliberately leaves Meloan stopped until the matching database backup is restored using the first rollback procedure below.

```bash
set -Eeuo pipefail
export PAGER=cat
RELEASE_SHA='2e13f358ec7a5ca2387be04014695ef2029b4d25'
STAGING_DIR="/var/www/meloan-releases/$RELEASE_SHA"
SWITCH_TS="$(date +%F-%H%M%S)"
OLD_APP="/var/www/meloan-prev-$SWITCH_TS"
FAILED_APP="/var/www/meloan-failed-$SWITCH_TS"
MIGRATION_APPLIED=0

recover_before_exit() {
  local rc="${1:-1}"
  trap - ERR INT TERM
  systemctl stop meloan.service >/dev/null 2>&1 || true

  if [[ -d "$OLD_APP" ]]; then
    if [[ -e /var/www/meloan ]]; then
      mv /var/www/meloan "$FAILED_APP" || true
    fi
    if [[ ! -e /var/www/meloan ]]; then
      mv "$OLD_APP" /var/www/meloan || true
    fi
  fi

  if [[ "$MIGRATION_APPLIED" == '0' && -d /var/www/meloan ]]; then
    chown -R www-data:www-data /var/www/meloan || true
    chown root:www-data /var/www/meloan/.env.production || true
    chmod 640 /var/www/meloan/.env.production || true
    systemctl start meloan.service || true
  else
    printf '%s\n' 'Migration 0012 may be applied; previous app path restored and Meloan remains stopped. Restore the approved database backup before starting it.' >&2
  fi
  exit "$rc"
}

trap 'recover_before_exit $?' ERR
trap 'recover_before_exit 130' INT
trap 'recover_before_exit 143' TERM

test -d "$STAGING_DIR/dist"
test -f "$STAGING_DIR/.env.production"
test ! -e "$OLD_APP"
test ! -e "$FAILED_APP"
systemctl is-active --quiet meloan.service
systemctl is-active --quiet fullfridge.service
systemctl is-active --quiet nginx.service
systemctl is-active --quiet postgresql.service
FULLFRIDGE_RESTARTS_BEFORE="$(systemctl show fullfridge.service -p NRestarts --value)"

systemctl stop meloan.service
if systemctl is-active --quiet meloan.service; then
  printf '%s\n' 'meloan.service did not stop; aborting before migration.' >&2
  exit 1
fi
test "$(systemctl is-active meloan.service || true)" = 'inactive'
systemctl is-active --quiet fullfridge.service
systemctl is-active --quiet nginx.service
systemctl is-active --quiet postgresql.service

cd "$STAGING_DIR"
set -a
. "$STAGING_DIR/.env.production"
set +a
PRE_STATUS_OUTPUT="$(npm run db:migrate -- --status)"
printf '%s\n' "$PRE_STATUS_OUTPUT"
PRE_STATUS_JSON="$(printf '%s\n' "$PRE_STATUS_OUTPUT" | sed -n '/^{/,$p')"
printf '%s\n' "$PRE_STATUS_JSON" | jq -e '.pending == ["0012_add_invitation_purpose.sql"]'
MIGRATE_OUTPUT="$(npm run db:migrate)"
MIGRATION_APPLIED=1
printf '%s\n' "$MIGRATE_OUTPUT"
printf '%s\n' "$MIGRATE_OUTPUT" | grep -F '0012_add_invitation_purpose.sql'
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -c "SELECT filename, checksum FROM schema_migrations WHERE filename='0012_add_invitation_purpose.sql';"
test "$(psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -Atc "SELECT count(*) FROM schema_migrations WHERE filename='0012_add_invitation_purpose.sql';")" = '1'
STATUS_OUTPUT="$(npm run db:migrate -- --status)"
printf '%s\n' "$STATUS_OUTPUT"
STATUS_JSON="$(printf '%s\n' "$STATUS_OUTPUT" | sed -n '/^{/,$p')"
printf '%s\n' "$STATUS_JSON" | jq -e '.pending == []'

mv /var/www/meloan "$OLD_APP"
if ! mv "$STAGING_DIR" /var/www/meloan; then
  mv "$OLD_APP" /var/www/meloan
  recover_before_exit 1
fi

chown -R www-data:www-data /var/www/meloan
chown root:www-data /var/www/meloan/.env.production
chmod 640 /var/www/meloan/.env.production
test "$(stat -c '%U:%G %a' /var/www/meloan/.env.production)" = 'root:www-data 640'

systemctl start meloan.service
systemctl is-active --quiet meloan.service
test "$(curl -fsS -o /dev/null -w '%{http_code}' https://meloan.ru/)" = '200'
curl -fsS https://meloan.ru/api/auth/providers | jq -e '.yandex == true'
YANDEX_LOCATION="$(curl -fsS -D - -o /dev/null https://meloan.ru/api/auth/yandex | awk 'BEGIN{IGNORECASE=1} /^location:/{sub(/^[^:]*:[[:space:]]*/, ""); sub(/\r$/, ""); print; exit}')"
printf '%s\n' "$YANDEX_LOCATION" | grep -F 'redirect_uri=https%3A%2F%2Fmeloan.ru%2Fapi%2Fauth%2Fyandex%2Fcallback'
systemctl is-active --quiet fullfridge.service
systemctl is-active --quiet nginx.service
systemctl is-active --quiet postgresql.service
test "$(systemctl show fullfridge.service -p NRestarts --value)" = "$FULLFRIDGE_RESTARTS_BEFORE"
test "$(curl -fsS -o /dev/null -w '%{http_code}' https://fullfridge.ru/)" = '200'
journalctl -u meloan.service --since '10 minutes ago' --no-pager

trap - ERR INT TERM
printf 'Retained previous application: %s\n' "$OLD_APP"
```

The pre-migration status must contain exactly one pending file, `0012_add_invitation_purpose.sql`; any other pending migration is a hard stop. The migration apply output must include `0012_add_invitation_purpose.sql`. The explicit `SELECT filename, checksum ...` query must return exactly one row, enforced by the following count assertion. The final `--status` output is only required to show `"pending": []`; dry-run status intentionally returns an empty `applied` array. Never substitute `db:push`.

The two renames are a controlled stopped-service switch, not an atomic operation. Failure of the second rename explicitly restores `$OLD_APP` to `/var/www/meloan` before exit. Any later automated gate failure invokes the same recovery handler. Record `OLD_APP`; do not restart PostgreSQL, nginx, `fullfridge.service`, or any unrelated service. Only `meloan.service` is stopped and started.

### 5. Complete controlled smoke gates

The automated root, provider, Yandex Location, logs, and Full Fridge isolation gates run before the recovery traps are removed. Then, in an authenticated controlled test session:

- create or reissue exactly one invitation on an approved controlled loan;
- confirm the UI shows the single returned link and exact six-digit code;
- verify both token access and code access;
- for `loan_access`, confirm the borrower is routed directly to the existing loan and no agreement acceptance is offered;
- verify confirmed copy and forced copy-error feedback;
- complete one Yandex login round trip and confirm the callback uses the exact registered URI;
- inspect service logs for startup, OAuth, migration, invitation, or uncaught errors without recording tokens, short codes, cookies, or OAuth secrets.

Do not create a payment or a real production loan for this smoke.

## Production execution record — 2026-07-20

- Deployed runtime SHA: `2e13f358ec7a5ca2387be04014695ef2029b4d25`.
- Verified artifact: `24,424,564` bytes; SHA-256 `27d066767f1e5300e4cfbbf75ce31ffe93dbdefe9add467f71c5c4cb48e78a64`.
- Verified backup timestamp: `2026-07-20-103336`; both the PostgreSQL custom-format dump and application archive are non-empty, and `pg_restore --list` accepts the dump.
- Retained previous application: `/var/www/meloan-prev-2026-07-20-142313`.
- Migration: `0012_add_invitation_purpose.sql` has exactly one tracking row; final status reports `pending: []`.
- Runtime: `meloan.service`, `fullfridge.service`, nginx, and PostgreSQL are active; Meloan and Full Fridge return HTTP `200`; both application services report `NRestarts=0` after the switch.
- Yandex OAuth: the live authorize redirect contains the current application Client ID and exact canonical callback; a real login callback returned `302`, followed by `/api/auth/user` returning `200` and the browser landing on `/master/dashboard`.
- UI smoke: the production root renders the approved story onboarding and fixed role CTAs; the existing loan details page renders `Обновить доступ заёмщика` plus the warning that a new link/code revokes the previous invitation.
- Deliberate limitation: no new invitation, payment, or loan was created during smoke. The only production loan is real, and reissuing access would revoke its existing invitation. Copy, Telegram, token access, and six-digit code flows remain covered by the 229-test release suite but were not mutated in production.
- Isolation: Full Fridge remained HTTP `200`, active, and at `NRestarts=0`; nginx, PostgreSQL, and Full Fridge were not restarted.
- Recent Meloan logs after the OAuth round trip contained no `uncaught`, `exception`, `fatal`, or `error` entries.

## Rollback

Rollback is mandatory if migration/status checks fail, Meloan does not start, the OAuth redirect is non-canonical, invitation access regresses, existing loan projections change unexpectedly, Meloan smoke fails, or the Full Fridge isolation gate fails.

### Migration applied but switch/start/automated smoke failed

The cutover recovery handler restores the previous application path and leaves `meloan.service` stopped whenever `MIGRATION_APPLIED=1`. Do not start the restored previous application against the migrated database. Replace the placeholder only with the verified `BACKUP_TS`, restore the matching database first, restore ownership and the protected environment mode, then start only Meloan:

```bash
set -Eeuo pipefail
BACKUP_TS='<approved-backup-timestamp>'
if systemctl is-active --quiet meloan.service; then
  printf '%s\n' 'Meloan must remain stopped until database restore completes.' >&2
  exit 1
fi
test "$(systemctl is-active meloan.service || true)" = 'inactive'
test -d /var/www/meloan
set -a
. /var/www/meloan/.env.production
set +a
pg_restore --clean --if-exists --no-owner --dbname="$DATABASE_URL" "/var/backups/meloan/db-$BACKUP_TS.dump"
chown -R www-data:www-data /var/www/meloan
chown root:www-data /var/www/meloan/.env.production
chmod 640 /var/www/meloan/.env.production
test "$(stat -c '%U:%G %a' /var/www/meloan/.env.production)" = 'root:www-data 640'
systemctl start meloan.service
systemctl is-active --quiet meloan.service
test "$(curl -fsS -o /dev/null -w '%{http_code}' https://meloan.ru/)" = '200'
systemctl is-active --quiet fullfridge.service
systemctl is-active --quiet nginx.service
systemctl is-active --quiet postgresql.service
test "$(curl -fsS -o /dev/null -w '%{http_code}' https://fullfridge.ru/)" = '200'
```

### Later rollback after a completed switch

Use the recorded retained application path. Stop only Meloan, move the failed candidate aside, restore the retained previous path, restore the matching pre-migration database, repair ownership and environment permissions, then start only Meloan:

```bash
set -Eeuo pipefail
BACKUP_TS='<approved-backup-timestamp>'
OLD_APP='<recorded-/var/www/meloan-prev-path>'
FAILED_APP="/var/www/meloan-failed-rollback-$(date +%F-%H%M%S)"
test -d "$OLD_APP"
systemctl stop meloan.service
if systemctl is-active --quiet meloan.service; then
  printf '%s\n' 'meloan.service did not stop; rollback aborted before filesystem changes.' >&2
  exit 1
fi
test "$(systemctl is-active meloan.service || true)" = 'inactive'
mv /var/www/meloan "$FAILED_APP"
if ! mv "$OLD_APP" /var/www/meloan; then
  mv "$FAILED_APP" /var/www/meloan
  printf '%s\n' 'Previous application rename failed; candidate path restored and Meloan remains stopped.' >&2
  exit 1
fi
set -a
. /var/www/meloan/.env.production
set +a
pg_restore --clean --if-exists --no-owner --dbname="$DATABASE_URL" "/var/backups/meloan/db-$BACKUP_TS.dump"
chown -R www-data:www-data /var/www/meloan
chown root:www-data /var/www/meloan/.env.production
chmod 640 /var/www/meloan/.env.production
test "$(stat -c '%U:%G %a' /var/www/meloan/.env.production)" = 'root:www-data 640'
systemctl start meloan.service
systemctl is-active --quiet meloan.service
test "$(curl -fsS -o /dev/null -w '%{http_code}' https://meloan.ru/)" = '200'
systemctl is-active --quiet fullfridge.service
systemctl is-active --quiet nginx.service
systemctl is-active --quiet postgresql.service
test "$(curl -fsS -o /dev/null -w '%{http_code}' https://fullfridge.ru/)" = '200'
```

After either rollback, recheck migration status and controlled existing-loan invariants. Do not restart Full Fridge, nginx, or PostgreSQL as part of rollback.
