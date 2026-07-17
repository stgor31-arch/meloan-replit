# Task 1 — rollout migration blockers

## Delivered

- Added `script/migrate.ts` and `db:migrate` for tracked PostgreSQL migrations.
  - Uses a PostgreSQL advisory lock for the complete run.
  - Creates and verifies the `schema_migrations` ledger.
  - Stores SHA-256 content hashes and rejects missing or changed applied migration files.
  - Loads SQL files in lexical order, with a separate transaction and ledger write per file.
  - Supports read-only `--dry-run` and `--status` to report pending files without creating a ledger or applying migrations.
- Moved compatible `loan_events` creation into `0005_add_secure_loan_invitations.sql`; `0007` now uses `IF NOT EXISTS`, so the later migration remains safe in the one-shot sequence.
- Added `draft` safely to the existing loan enum before `0011_migrate_pending_loans_to_draft.sql`. The data migration's predicate updates only rows whose current status is `pending`; active loans and financial history are untouched.
- Added `script/seed-legal-documents.ts` and `db:seed-legal`.
  - The seed list is exactly the eight canonical Markdown documents (`cookies`, `data-retention`, `electronic-interaction`, `personal-data-consent`, `privacy`, `service-role`, `support-policy`, `terms`).
  - It never scans the directory, so no `* 2.md` duplicate can enter production data.
  - It inserts deterministic `2026-07-17-test.1` published versions with SHA-256 hashes and preserves the source content including the Russian lawyer-review warnings. A repeat seed verifies the existing hash; content drift is rejected instead of mutating an accepted published version.
- Versioned acceptance now rejects an empty published-document set.
- Session cookies remain secure by default; only explicit `SESSION_COOKIE_SECURE=false` changes the setting for loopback staging.

## Tests added

- Migration runner: ordered application, per-file ledger hashes, checksum drift rejection, dry run, and `loan_events` migration placement/compatibility.
- Legal seed: exact canonical selection, warning retention, SHA-256 format, published status, repeat-seed idempotency, and published-version drift rejection.
- Versioned acceptance: empty published-document set rejects.
- Session cookie: secure default and explicit false override.

## Verification

- Targeted Vitest: 5 files, 19 tests passed.
- TypeScript: `tsc --noEmit` passed.
- Full Vitest: 48 files, 160 tests passed (run outside the restricted sandbox because Supertest needs local ephemeral ports).
- Production build: passed.
- Mobile Playwright E2E: 13 tests passed.
- `git diff --check`: passed.

## Operational use

1. Back up and validate the intended database first.
2. Inspect the ledger and pending SQL: `npm run db:migrate -- --status`.
3. Apply migrations once the candidate SHA and database are confirmed: `npm run db:migrate`.
4. Seed the eight technical legal versions: `npm run db:seed-legal`.

## Safety notes

- A previously applied migration whose local SQL changes will now stop the run with a checksum-drift error. This is intentional: investigate and restore the matching SHA rather than editing production history.
- Independent review found and the final patch resolved three rollout blockers: the missing `draft` enum value, mutating status mode, and legal-version overwrite on seed conflict.

## P1 follow-up fix

- Legal seed executes all eight canonical documents through one PostgreSQL transaction on a single checked-out client. Any document failure issues `ROLLBACK`; only a complete set issues `COMMIT`.
- Versioned acceptance now requires exactly one published document for every canonical legal type. Partial sets, unknown/missing types, and duplicate types are rejected before consent or snapshot writes.
- Regression verification: targeted 18/18 tests, full 48 files / 165 tests, TypeScript, and production build all passed.
- No VPS, credentials, or duplicate user files were changed.
