# Payment Confirmation and Push Reliability Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Confirm overdue payments correctly and make payment/reminder push delivery observable and retryable.

**Architecture:** Select the payable schedule row consistently in the domain service and client, prioritizing overdue rows. Keep in-app notification creation transactional through loan events, but claim push only after delivery succeeds; add explicit reminder generation for upcoming and overdue obligations with dedupe keys.

**Tech Stack:** TypeScript, Express, Drizzle/PostgreSQL, React Query, Vitest, web-push.

## Global Constraints

- Early or increased payments support only `reduce_term` and `reduce_payment`.
- Existing pending payment request must be preserved and confirmed only after deployment verification.
- Do not touch unrelated duplicate files ending in ` 2`.
- Deploy and restart only `meloan.service`; verify adjacent Full Fridge service afterward.

---

### Task 1: Overdue payment confirmation

**Files:**
- Modify: `server/services/payment-service.ts`
- Modify: `client/src/pages/master/loan-details.tsx`
- Test: `server/services/payment-service.test.ts`

- [ ] Add a regression test where an overdue row precedes an upcoming row and a regular payment confirms without an overpayment strategy.
- [ ] Run the focused test and verify it fails with `Overpayment strategy required`.
- [ ] Add one shared schedule-selection rule that prioritizes `overdue`, then `upcoming`; use it for validation and UI comparison.
- [ ] Run focused payment and loan-details tests.

### Task 2: Reliable push delivery state

**Files:**
- Modify: `server/services/notification-service.ts`
- Modify: `server/routes/notifications.ts`
- Modify: `server/pushNotifications.ts`
- Test: `server/services/notification-service.test.ts`

- [ ] Add failing tests proving a notification is marked dispatched only after successful gateway delivery and stays pending after failure or disabled preferences.
- [ ] Replace pre-delivery claiming with a success-only repository operation and preserve retryable pending rows.
- [ ] Make gateway failures propagate after invalid subscriptions are cleaned up.
- [ ] Run notification tests.

### Task 3: Due and overdue reminders

**Files:**
- Modify: `server/pushNotifications.ts`
- Test: `server/pushNotifications.test.ts`

- [ ] Add failing tests for tomorrow reminders and overdue reminders, including deduplication and lender/borrower recipients.
- [ ] Generate in-app reminder records for active upcoming and overdue obligations, then let the dispatcher deliver enabled push notifications.
- [ ] Run reminder tests.

### Task 4: Verification and production release

**Files:**
- Update only files from Tasks 1-3 and this plan.

- [ ] Run `npm test`, `npm run check`, and `npm run build`.
- [ ] Review the diff and commit only intentional files.
- [ ] Back up the production database and current release, deploy the verified commit, and restart only `meloan.service`.
- [ ] Smoke-test Meloan, Full Fridge, service restart counts, notification generation, and the pending payment request.
- [ ] Confirm the existing 50,000 RUB request through the application path only after all release checks pass.
