# Release G — canonical OAuth, durable invitations, and story onboarding

## Candidate and scope

- Status: local candidate verified; production deployment and all production smoke checks are pending final whole-branch review.
- Logical range: `511e0bc0f929b2beef3c1c2175da1294a15edc34..c85ab89b00161df6fb7c62f44225d2ee37e8eece` (`511e0bc..c85ab89`, 12 commits).
- Candidate SHA: `c85ab89b00161df6fb7c62f44225d2ee37e8eece`.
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

### 3. Install the reviewed artifact and enforce the canonical origin

After installing the exact reviewed artifact at `/var/www/meloan`, update only the public URL entry without printing other environment values:

```bash
if grep -q '^PUBLIC_APP_URL=' /var/www/meloan/.env.production; then
  sed -i 's#^PUBLIC_APP_URL=.*#PUBLIC_APP_URL=https://meloan.ru#' /var/www/meloan/.env.production
else
  printf '%s\n' 'PUBLIC_APP_URL=https://meloan.ru' >> /var/www/meloan/.env.production
fi
grep -qx 'PUBLIC_APP_URL=https://meloan.ru' /var/www/meloan/.env.production
```

Before continuing, confirm the external Yandex application has exactly `https://meloan.ru/api/auth/yandex/callback` registered.

### 4. Check and apply migration `0012`

```bash
cd /var/www/meloan
set -a
. /var/www/meloan/.env.production
set +a
npm run db:migrate -- --status
npm run db:migrate
npm run db:migrate -- --status
```

The final status must include `0012_add_invitation_purpose.sql` in `applied` and show `pending=[]`. Stop on checksum drift or any migration error; never substitute `db:push`.

### 5. Restart only Meloan

```bash
systemctl restart meloan.service
systemctl is-active --quiet meloan.service
journalctl -u meloan.service --since '10 minutes ago' --no-pager
```

Do not restart PostgreSQL, nginx, `fullfridge.service`, or any unrelated service.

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
