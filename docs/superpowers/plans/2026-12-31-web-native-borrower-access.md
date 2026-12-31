# Meloan web-native design and access implementation plan

**Goal:** A responsive, iOS-inspired web shell and secure repeat borrower access.

**Architecture:** Shared React brand shell + navigation; existing business logic stays. Server owns access and credentials, PWA only renders and requests authentication.
**Spec:** docs/superpowers/specs/2026-12-31-web-native-borrower-access-design.md

- [ ] Verify current production commit and approved iOS branch; preserve public SEO and PWA network-only API rule.
- [ ] Add failing UI tests for shared brand artwork, role choices and accessible glass nav; implement theme/layout; test 320/390/768px and existing tests.
- [ ] Add failing auth tests: no enrollment without verified invitation and loan grant, wrong PIN never grants, throttling by device, expiration/revocation, session regeneration, no client secret.
- [ ] Implement server device registry/migration, protected create/unlock/lock/revoke endpoints, feature-gated UI; preserve recovery and existing invitation flow.
- [ ] Add passkey enrollment/authentication via maintained WebAuthn library, server UV, challenge/expiry/replay/origin/RP validation; check supported iOS Safari/PWA behavior; use PIN fallback.
- [ ] End-to-end tests, security review of public invitation data, no real loan data; present isolated preview for approval before production DB migration and rollout.
