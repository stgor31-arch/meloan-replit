# Meloan Auth, Invitations and Stories Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Restore Yandex login, support secure borrower-access invitations for already issued loans, and replace the text-heavy welcome page with a story carousel and always-visible role CTAs.

**Architecture:** Keep OAuth callback construction in one server helper backed by `PUBLIC_APP_URL`. Extend hashed invitations with a server-derived purpose and preserve active loan state when issuing access. Build invitation sharing and onboarding stories as focused client components with explicit success/error states.

**Tech Stack:** TypeScript 5.6, Express 4, PostgreSQL/Drizzle, React 19, TanStack Query, Wouter, Tailwind CSS, Radix Dialog, Vitest/Testing Library.

## Global Constraints

- Production callback is exactly `https://meloan.ru/api/auth/yandex/callback` with no trailing slash.
- Production requires a valid HTTPS `PUBLIC_APP_URL`; OAuth client secrets must never be logged or returned.
- Invitation plaintext token and six-digit code are returned once and never persisted; only hashes remain in PostgreSQL.
- `loan_access` is allowed only for `active` and `overdue` and must not change loan status or reopen agreement acceptance.
- Agreement invitations may be created or reissued for `draft`, `change_requested`, `invitation_sent`, `invitation_viewed`, and `awaiting_borrower_confirmation` without rolling status backward.
- `closed`, `cancelled`, and `rejected` cannot issue invitations.
- New invitation creation revokes previous unrevoked invitations for the same loan in the same transaction.
- CTA buttons remain visible on the first viewport and are visually distinct from story cards.
- The first screen states: `Meloan помогает оформить условия, вести график и сохранять историю. Мы не выдаём деньги и не являемся кредитором.`
- Do not modify, stage, or delete user-owned untracked files matching `client/src/**/* 2.*`.

---

### Task 1: Canonical Yandex OAuth Callback

**Files:**
- Create: `server/oauthProviders.test.ts`
- Modify: `server/oauthProviders.ts`
- Modify: `.env.example`

**Interfaces:**
- Produces: `getOAuthCallbackUrl(req: { protocol?: string; hostname: string }, provider: "yandex" | "vk"): string`
- Produces: `validateOAuthPublicAppUrl(): void`

- [ ] **Step 1: Write failing callback tests**

Create tests that set and restore `NODE_ENV` and `PUBLIC_APP_URL`, then assert:

```ts
expect(getOAuthCallbackUrl({ hostname: "internal.local" }, "yandex"))
  .toBe("https://meloan.ru/api/auth/yandex/callback");
expect(() => validateOAuthPublicAppUrl()).toThrow("PUBLIC_APP_URL");
```

Also cover trimming a trailing slash and development fallback to the request hostname.

- [ ] **Step 2: Run the focused test and verify RED**

Run: `pnpm vitest run server/oauthProviders.test.ts`

Expected: FAIL because the exported callback helpers do not exist.

- [ ] **Step 3: Implement the shared callback helper**

In `server/oauthProviders.ts`, validate `PUBLIC_APP_URL` with `new URL()`, require `https:` in production, remove the trailing slash, and build `/api/auth/${provider}/callback`. Call `validateOAuthPublicAppUrl()` when registering routes. Replace all authorize and token-exchange callback interpolation with `getOAuthCallbackUrl(req, provider)`.

Development may fall back to `${req.protocol ?? "https"}://${req.hostname}`. Production may not infer its public origin from `Host`.

- [ ] **Step 4: Document the environment value**

Add this exact non-secret line to `.env.example`:

```dotenv
PUBLIC_APP_URL=https://meloan.ru
```

- [ ] **Step 5: Verify GREEN and commit**

Run:

```bash
pnpm vitest run server/oauthProviders.test.ts
pnpm tsc --noEmit
```

Expected: tests PASS and TypeScript exits `0`.

Commit: `fix: use canonical OAuth callback URL`

---

### Task 2: Purpose-Aware Secure Invitations

**Files:**
- Create: `migrations/0012_add_invitation_purpose.sql`
- Modify: `shared/schema.ts`
- Modify: `server/domain/invitations.ts`
- Modify: `server/domain/invitations.test.ts`
- Modify: `server/routes/invitations.ts`
- Modify: `server/routes/invitations.test.ts`
- Modify: `server/repositories/invitation-repository.ts`
- Modify: `server/routes/acceptance.ts`
- Modify: `server/routes/acceptance.test.ts`
- Modify: `server/routes.ts`
- Modify: `server/db/migration-runner.test.ts`

**Interfaces:**
- Produces: `type InvitationPurpose = "agreement" | "loan_access"`
- Produces: `getInvitationPurposeForStatus(status: LoanStatus): InvitationPurpose | null`
- Extends: `StoredInvitation` with `purpose: InvitationPurpose`
- Extends GET invitation response with `purpose`

- [ ] **Step 1: Write failing domain and migration tests**

Assert the exact mapping:

```ts
expect(getInvitationPurposeForStatus("draft")).toBe("agreement");
expect(getInvitationPurposeForStatus("invitation_sent")).toBe("agreement");
expect(getInvitationPurposeForStatus("active")).toBe("loan_access");
expect(getInvitationPurposeForStatus("overdue")).toBe("loan_access");
expect(getInvitationPurposeForStatus("closed")).toBeNull();
```

Update the migration-runner test to read `0012_add_invitation_purpose.sql` and require `ADD COLUMN IF NOT EXISTS`, default `agreement`, a check constraint for both exact values, and removal of the default after backfill.

- [ ] **Step 2: Run focused tests and verify RED**

Run: `pnpm vitest run server/domain/invitations.test.ts server/db/migration-runner.test.ts`

Expected: FAIL for missing mapping and migration.

- [ ] **Step 3: Add the purpose type, schema and idempotent migration**

Add to the Drizzle table:

```ts
purpose: varchar("purpose")
  .$type<InvitationPurpose>()
  .notNull()
  .default("agreement"),
```

The SQL migration must add/backfill/validate `agreement | loan_access` without rewriting existing invitation secrets.

- [ ] **Step 4: Write failing route tests**

Extend the fake repository rows with `purpose`. Add tests that:

- return `purpose` from creation and lookup;
- promote a `loan_access` grant immediately after GET or short-code lookup;
- do not promote an `agreement` grant;
- reject agreement acceptance endpoints for a `loan_access` invitation.

Use spies with exact assertions:

```ts
expect(promoteBorrowerAccess).toHaveBeenCalledWith(expect.anything(), "loan-1");
```

- [ ] **Step 5: Implement purpose-aware repository creation**

Inside the existing transaction, read the loan status and derive purpose using `getInvitationPurposeForStatus`. Throw when it returns `null`. Only change `draft` or `change_requested` to `invitation_sent`; preserve all other allowed statuses. Revoke previous unrevoked invitations, then insert the new row with `purpose`.

- [ ] **Step 6: Implement access promotion and acceptance isolation**

Add `promoteBorrowerAccess(req, loanId)` to invitation route dependencies. After granting access through token or code, immediately promote only when `purpose === "loan_access"`. Include `purpose` in public responses. Acceptance, request-change and reject routes return `409` with `{ message: "Invitation does not require agreement" }` for `loan_access`.

Wire promotion in `server/routes.ts` using the existing domain function.

- [ ] **Step 7: Verify GREEN and commit**

Run:

```bash
pnpm vitest run server/domain/invitations.test.ts server/routes/invitations.test.ts server/routes/acceptance.test.ts server/db/migration-runner.test.ts
pnpm tsc --noEmit
```

Expected: tests PASS and TypeScript exits `0`.

Commit: `feat: support borrower access invitations`

---

### Task 3: Reliable Invitation Sharing UI

**Files:**
- Create: `client/src/lib/clipboard.ts`
- Create: `client/src/lib/clipboard.test.ts`
- Create: `client/src/components/loans/invitation-share-dialog.tsx`
- Create: `client/src/components/loans/invitation-share-dialog.test.tsx`
- Modify: `client/src/lib/api.ts`
- Modify: `client/src/pages/master/loan-details.tsx`
- Modify: `client/src/pages/borrower/invite.tsx`
- Create: `client/src/pages/borrower/invite-access.test.tsx`

**Interfaces:**
- Produces: `copyText(value: string): Promise<void>`
- Produces: `LoanInvitation` with `id`, `purpose`, `token`, `shortCode`, `expiresAt`
- Produces: `InvitationShareDialog` receiving `invitation`, `loan`, `open`, `onOpenChange`

- [ ] **Step 1: Write failing clipboard tests**

Cover resolved Clipboard API, rejected/missing API with `textarea + document.execCommand("copy")`, and rejection when both methods fail. Success must only resolve after a copy method reports success.

- [ ] **Step 2: Implement `copyText` and verify GREEN**

Run: `pnpm vitest run client/src/lib/clipboard.test.ts`

Expected: PASS.

- [ ] **Step 3: Write failing share-dialog tests**

Render a deterministic invitation and assert visible link, exact six-digit code, expiry, «Скопировать ссылку», «Скопировать код», and a Telegram anchor whose `href` starts with `https://t.me/share/url?`, with `target="_blank"` and `rel` containing `noopener`.

Mock `copyText` and assert success toast only after resolution and destructive toast on rejection.

- [ ] **Step 4: Implement the dialog**

Use the existing Radix `Dialog`. Build the invite URL from `window.location.origin` and the token. Do not persist token/code outside component/query state. Include the replacement warning before creation in the loan-details action copy.

- [ ] **Step 5: Replace broken loan-detail handlers**

Remove `createFreshInviteLink`, direct `navigator.clipboard` usage and `window.open`. Use one mutation to create a single invitation, store its response in local state, and open the dialog. Show these labels:

- `draft`: `Создать приглашение`
- pre-acceptance statuses: `Выпустить новую ссылку и код`
- `active`: `Дать заёмщику доступ`
- `overdue`: `Обновить доступ заёмщика`

Hide the action for unsupported terminal statuses. Surface API errors through a destructive toast.

- [ ] **Step 6: Add the borrower access landing state**

When GET invitation returns `purpose === "loan_access"`, set `currentBorrowerLoanId`, set role `borrower`, and render a concise success screen with a button `Открыть займ` leading to `/borrower/overview`. Do not render agreement steps or call agreement acceptance for this purpose.

- [ ] **Step 7: Verify GREEN and commit**

Run:

```bash
pnpm vitest run client/src/lib/clipboard.test.ts client/src/components/loans/invitation-share-dialog.test.tsx client/src/pages/borrower/invite-access.test.tsx
pnpm tsc --noEmit
```

Expected: tests PASS and TypeScript exits `0`.

Commit: `fix: make loan invitations shareable`

---

### Task 4: Story Onboarding and First-Viewport CTA

**Files:**
- Create: `client/src/components/onboarding/story-data.ts`
- Create: `client/src/components/onboarding/story-carousel.tsx`
- Create: `client/src/components/onboarding/story-viewer.tsx`
- Create: `client/src/components/onboarding/story-carousel.test.tsx`
- Modify: `client/src/pages/welcome.tsx`
- Modify: `client/src/pages/welcome.test.tsx`

**Interfaces:**
- Produces: `StoryItem` with `id`, `kind`, `title`, `summary`, `body`, `visual`, `theme`, optional `cta`, and `priority`
- Produces: `StoryCarousel({ stories }: { stories: StoryItem[] })`

- [ ] **Step 1: Write failing carousel and welcome tests**

Assert the five story titles, accessible horizontal region, next-card affordance, dialog opening from «Подробнее», Escape close, and visible role buttons. Replace the old heading expectation with:

```ts
screen.getByRole("heading", {
  name: "Оформляйте договорённости и ведите частные займы в одном месте",
});
screen.getByText(
  "Meloan помогает оформить условия, вести график и сохранять историю. Мы не выдаём деньги и не являемся кредитором.",
);
```

Assert old vertically stacked feature copy is not rendered as standalone page sections.

- [ ] **Step 2: Run focused tests and verify RED**

Run: `pnpm vitest run client/src/components/onboarding/story-carousel.test.tsx client/src/pages/welcome.test.tsx`

Expected: FAIL because story components and new copy do not exist.

- [ ] **Step 3: Implement typed local story data**

Create the five approved stories: how Meloan works; shared calculation/schedule; documents/confirmations; payment history; service role. Keep the array export independent of rendering so it can later be replaced by API data.

- [ ] **Step 4: Implement carousel and viewer**

Use horizontal overflow, `snap-x snap-mandatory`, portrait `148–168 px × 220–240 px` cards, `rounded-3xl`, a partial next card, keyboard-focusable buttons and a compact active indicator. Use the existing Radix Dialog for the viewer with close/previous/next controls. Do not implement autoplay. Respect reduced motion by avoiding mandatory motion animations.

- [ ] **Step 5: Rebuild the welcome layout**

Remove `TRUST_ITEMS`, `STEPS`, the text-heavy feature stack and the «Как работает Meloan» expander. Render compact header, approved heading/disclaimer, carousel, and a sticky safe-area CTA panel. Keep role routing behavior unchanged. Add bottom padding so content is never hidden under the CTA panel.

- [ ] **Step 6: Verify GREEN, responsive semantics and commit**

Run:

```bash
pnpm vitest run client/src/components/onboarding/story-carousel.test.tsx client/src/pages/welcome.test.tsx
pnpm tsc --noEmit
```

Expected: tests PASS and TypeScript exits `0`.

Commit: `feat: add story onboarding to welcome screen`

---

### Task 5: Integrated Verification and Release Evidence

**Files:**
- Modify: `docs/operations/releases/release-g.md`

**Interfaces:**
- Consumes all prior task outputs.
- Produces repeatable verification and rollback evidence for the release.

- [ ] **Step 1: Run complete local verification**

Run:

```bash
pnpm test
pnpm tsc --noEmit
pnpm build
git diff --check
```

Expected: all commands exit `0`.

- [ ] **Step 2: Inspect the built welcome and invitation flows**

Serve the production build locally and verify mobile widths `320`, `375`, and `430` px: CTA visible on initial viewport, carousel swipes horizontally, dialog is keyboard closable, and invitation link/code buttons show deterministic success or errors.

- [ ] **Step 3: Record release and environment requirements**

Create `release-g.md` with commit IDs, tests, build result, migration `0012`, required `PUBLIC_APP_URL=https://meloan.ru`, exact Yandex callback, backup commands, migration command, target service-only restart, rollback path, and Meloan plus Full Fridge smoke checks.

- [ ] **Step 4: Commit release evidence**

Commit: `docs: record auth and onboarding release`

- [ ] **Step 5: Deploy with isolation and verify production**

Back up PostgreSQL and `/var/www/meloan`; deploy the reviewed artifact; set `PUBLIC_APP_URL=https://meloan.ru`; run migrations; restart only `meloan.service`. Verify `/`, `/api/auth/providers`, `/api/auth/yandex` Location, invitation creation/access, and service logs. Confirm `fullfridge.service` remains active and its HTTP smoke check still returns `200`.

The external Yandex application must register the exact Callback URI `https://meloan.ru/api/auth/yandex/callback` before declaring Yandex login fixed.
