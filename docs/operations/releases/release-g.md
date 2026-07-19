# Release G — canonical OAuth, durable invitations, and story onboarding

## Candidate and scope

- Status: local candidate verified; production deployment and all production smoke checks are pending final whole-branch review.
- Logical range: `511e0bc0f929b2beef3c1c2175da1294a15edc34..c85ab89b00161df6fb7c62f44225d2ee37e8eece` (`511e0bc..c85ab89`, 12 commits).
- Candidate SHA: `c85ab89b00161df6fb7c62f44225d2ee37e8eece`.
- Reviewed runtime artifact: `/tmp/meloan-c85ab89.tar.gz`, exactly `24,415,644` bytes.
- Reviewed runtime artifact SHA-256: `d50101d28cd1a1d9a1a6cfb2e2e8d885c3e6548d14d1b1fb6b4041830e546972`.
- Scope: canonical OAuth callback construction, production URL validation, durable borrower-access invitations, deterministic invitation sharing, and mobile story onboarding with first-viewport role CTAs.
- Database change: the thirteenth tracked migration, `migrations/0012_add_invitation_purpose.sql`, adds and backfills the non-null invitation purpose (`agreement | loan_access`), adds the check constraint, and removes the temporary default. It does not rewrite invitation token or short-code hashes.
- Required production environment: `PUBLIC_APP_URL=https://meloan.ru`.
- Exact Yandex Callback URI, including scheme/path and without a trailing slash: `https://meloan.ru/api/auth/yandex/callback`.
- External prerequisite: the Yandex ID application must register that exact Callback URI before Yandex login can be declared fixed.

## Local verification evidence

Run on 2026-07-18 against the candidate SHA above:

- Full Vitest suite: 55 files passed, 205 tests passed, 0 failed.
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
git archive --format=tar.gz --output=/tmp/meloan-c85ab89.tar.gz c85ab89b00161df6fb7c62f44225d2ee37e8eece
test "$(stat -f '%z' /tmp/meloan-c85ab89.tar.gz)" = '24415644'
printf '%s  %s\n' 'd50101d28cd1a1d9a1a6cfb2e2e8d885c3e6548d14d1b1fb6b4041830e546972' '/tmp/meloan-c85ab89.tar.gz' | shasum -a 256 -c -
```

This archive intentionally pins the runtime candidate `c85ab89`; the later Release G evidence commits change documentation only.

## Mobile and interaction evidence

The reviewed production-build browser render established the approved heading geometry:

| Viewport | Heading lines | First-viewport evidence |
| --- | ---: | --- |
| `320 px` | 3 | At `320 × 640`, the first `Подробнее` bottom is `436.7 px`; the fixed CTA panel starts at `507 px`, leaving `70.3 px` between them and keeping the CTAs inside the initial viewport. |
| `375 px` | 3 | CTA remains inside the initial viewport. |
| `430 px` | 2 | CTA remains inside the initial viewport. |

The passing interaction suite verifies real snap-offset normalization, horizontal story swipe, independent carousel/dialog state, Escape close with trigger-focus restoration, and keyboard navigation. Invitation tests verify one deterministic returned link and six-digit code, success only after confirmed copy, a destructive error when copy fails, safe Telegram sharing, and single-flight invitation creation. These automated checks do not replace the pending production invitation smoke.

## Production checklist — pending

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
scp /tmp/meloan-c85ab89.tar.gz "$AUTHORIZED_VPS:/tmp/meloan-c85ab89.tar.gz"
```

On the authorized VPS, verify the received bytes before extraction, create a new versioned directory on the same filesystem as `/var/www/meloan`, copy the protected environment file without printing it, enforce the canonical public URL in the copy, and build/test the staged release:

```bash
RELEASE_SHA='c85ab89b00161df6fb7c62f44225d2ee37e8eece'
ARTIFACT='/tmp/meloan-c85ab89.tar.gz'
EXPECTED_SHA256='d50101d28cd1a1d9a1a6cfb2e2e8d885c3e6548d14d1b1fb6b4041830e546972'
STAGING_DIR="/var/www/meloan-releases/$RELEASE_SHA"
test "$(stat -c '%s' "$ARTIFACT")" = '24415644'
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
npm test
npm run build
chown -R www-data:www-data "$STAGING_DIR"
```

Do not continue if the size/checksum differs, staging tests or build fail, or `.env.production` cannot be copied securely. Before migration, confirm the external Yandex application has exactly `https://meloan.ru/api/auth/yandex/callback` registered.

### 4. Check and apply migration `0012`

```bash
RELEASE_SHA='c85ab89b00161df6fb7c62f44225d2ee37e8eece'
STAGING_DIR="/var/www/meloan-releases/$RELEASE_SHA"
cd "$STAGING_DIR"
set -a
. "$STAGING_DIR/.env.production"
set +a
npm run db:migrate -- --status
MIGRATE_OUTPUT="$(npm run db:migrate)"
printf '%s\n' "$MIGRATE_OUTPUT"
printf '%s\n' "$MIGRATE_OUTPUT" | grep -F '0012_add_invitation_purpose.sql'
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -c "SELECT filename, checksum FROM schema_migrations WHERE filename='0012_add_invitation_purpose.sql';"
test "$(psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -Atc "SELECT count(*) FROM schema_migrations WHERE filename='0012_add_invitation_purpose.sql';")" = '1'
STATUS_OUTPUT="$(npm run db:migrate -- --status)"
printf '%s\n' "$STATUS_OUTPUT"
printf '%s\n' "$STATUS_OUTPUT" | grep -F '"pending": []'
```

The migration apply output must include `0012_add_invitation_purpose.sql`. The explicit `SELECT filename, checksum ...` query must return exactly one row, enforced by the following count assertion. The final `--status` output is only required to show `"pending": []`; dry-run status intentionally returns an empty `applied` array. Stop on checksum drift or any migration error; never substitute `db:push`.

### 5. Atomically switch the application and restart only Meloan

```bash
RELEASE_SHA='c85ab89b00161df6fb7c62f44225d2ee37e8eece'
STAGING_DIR="/var/www/meloan-releases/$RELEASE_SHA"
SWITCH_TS="$(date +%F-%H%M%S)"
OLD_APP="/var/www/meloan-prev-$SWITCH_TS"
test -d "$STAGING_DIR/dist"
test -f "$STAGING_DIR/.env.production"
mv /var/www/meloan "$OLD_APP"
mv "$STAGING_DIR" /var/www/meloan
systemctl restart meloan.service
systemctl is-active --quiet meloan.service
journalctl -u meloan.service --since '10 minutes ago' --no-pager
printf 'Retained previous application: %s\n' "$OLD_APP"
```

Both application directories are on `/var/www`, so the rename switch remains on one filesystem and the old application is retained for rollback. Record `OLD_APP`. Do not restart PostgreSQL, nginx, `fullfridge.service`, or any unrelated service.

### 6. Meloan smoke gates

```bash
test "$(curl -fsS -o /dev/null -w '%{http_code}' https://meloan.ru/)" = '200'
curl -fsS https://meloan.ru/api/auth/providers | jq -e '.yandex == true'
YANDEX_LOCATION="$(curl -fsS -D - -o /dev/null https://meloan.ru/api/auth/yandex | awk 'BEGIN{IGNORECASE=1} /^location:/{sub(/^[^:]*:[[:space:]]*/, ""); sub(/\r$/, ""); print; exit}')"
printf '%s\n' "$YANDEX_LOCATION" | grep -F 'redirect_uri=https%3A%2F%2Fmeloan.ru%2Fapi%2Fauth%2Fyandex%2Fcallback'
journalctl -u meloan.service --since '10 minutes ago' --no-pager
```

Then, in an authenticated controlled test session:

- create or reissue exactly one invitation on an approved controlled loan;
- confirm the UI shows the single returned link and exact six-digit code;
- verify both token access and code access;
- for `loan_access`, confirm the borrower is routed directly to the existing loan and no agreement acceptance is offered;
- verify confirmed copy and forced copy-error feedback;
- complete one Yandex login round trip and confirm the callback uses the exact registered URI;
- inspect service logs for startup, OAuth, migration, invitation, or uncaught errors without recording tokens, short codes, cookies, or OAuth secrets.

Do not create a payment or a real production loan for this smoke.

### 7. Full Fridge isolation gate

```bash
systemctl is-active --quiet fullfridge.service
test "$(systemctl show fullfridge.service -p NRestarts --value)" = "$FULLFRIDGE_RESTARTS_BEFORE"
test "$(curl -fsS -o /dev/null -w '%{http_code}' https://fullfridge.ru/)" = '200'
```

All three checks must pass after Meloan deployment.

## Rollback

Rollback is mandatory if migration/status checks fail, Meloan does not start, the OAuth redirect is non-canonical, invitation access regresses, existing loan projections change unexpectedly, Meloan smoke fails, or the Full Fridge isolation gate fails.

Replace `<approved-backup-timestamp>` only with the verified `BACKUP_TS` recorded before deployment. Stop only Meloan, restore both matching artifacts, then start and smoke both sites:

```bash
systemctl stop meloan.service
mv /var/www/meloan "/var/www/meloan-failed-$(date +%F-%H%M%S)"
tar -C /var/www -xzf '/var/backups/meloan/app-<approved-backup-timestamp>.tgz'
chown -R www-data:www-data /var/www/meloan
set -a
. /var/www/meloan/.env.production
set +a
pg_restore --clean --if-exists --no-owner --dbname="$DATABASE_URL" '/var/backups/meloan/db-<approved-backup-timestamp>.dump'
systemctl start meloan.service
systemctl is-active --quiet meloan.service
test "$(curl -fsS -o /dev/null -w '%{http_code}' https://meloan.ru/)" = '200'
systemctl is-active --quiet fullfridge.service
test "$(curl -fsS -o /dev/null -w '%{http_code}' https://fullfridge.ru/)" = '200'
```

After rollback, recheck migration status and the controlled existing-loan invariants. Do not restart Full Fridge as part of rollback.
