# Email and VK access Implementation Plan
> **For agentic workers:** Execute task-by-task with TDD and verify before completion.
**Goal:** Add email OTP and explicit VK linking to existing accounts, with account passkeys for subsequent login.
**Architecture:** Express routes use injected repositories, DB transactions and a TLS SMTP adapter. Authenticated account ids remain unchanged; VK uses existing OAuth services with explicit linking, not email auto-merging. Client displays only enabled methods.
**Tech stack:** React, Express, drizzle/PostgreSQL, nodemailer, SimpleWebAuthn.
**Spec:** docs/superpowers/specs/2026-12-31-email-vk-access.md
## Global constraints
- Feature flags off without verified transport; no secrets or user data in Git/logs.
- Migration additive, existing loan ids untouched. E-mail code expires in ten minutes, binds to session, maximum five failed attempts.
## Review focus
- Wrong and replayed code, concurrent consume, expired challenge, session mismatch.
- Existing provider email collision and VK linkage to another account.
- SMTP failure and unsupported provider config, no dead buttons.
- Revoked or forged passkey assertion, origin, challenge and user verification.
## Tasks
1. Add email challenge and identity repo, tests, migration and TLS SMTP adapter.
2. Add email login flow, verified account linking, protected VK link and login, updated endpoints, client states.
3. Add account passkey repository and WebAuthn routes; security settings and login UI.
4. Typecheck, unit/DB tests, build, preview; deliver isolated branch and provider setup instructions.
