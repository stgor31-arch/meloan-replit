# Release F — plans, hardening, and one-shot delivery

- Logical range: `217c8f5..25d23831f818b8d29bd26483c9a0c315f2ca1cd6`
- Scope: payment-free plan discovery, security/logging/test hardening, revised legal drafts, tracked migrations, atomic legal seed, production delivery.
- Payment scope: no payment provider or real payment wiring is enabled.
- Candidate SHA: `25d23831f818b8d29bd26483c9a0c315f2ca1cd6`.
- Verified baseline backup: DB `/var/backups/meloan/db-2026-07-17-224057.dump` (`0adb6d9de9eb8c67d92af225b37ed63cb5e962ac6dd63f6767ce851f762ec69e`); app `/var/backups/meloan/app-2026-07-17-224057.tgz` (`7110afa9768b1cae98fa2e07521bc57e8aacd84d812955a6967b74048338d304`).
- Staging database: restored from the verified dump; baseline counts `users=1`, `loans=1`, `payment_requests=8`; no upgrade tables/columns were present before migration.
- Production backup immediately before migration: pending.
- Staging evidence: pending final candidate run.
- Production evidence: pending final deployment.
- Adjacent service gate: `fullfridge.ru` must remain HTTP 200 and `fullfridge.service` must not restart.
- Rollback: stop only `meloan.service`, restore the final pre-migration DB dump and app archive, start Meloan, then verify both sites.
- Result: pending final one-shot rollout.
