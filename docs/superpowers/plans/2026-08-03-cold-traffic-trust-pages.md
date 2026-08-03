# Meloan Cold-Traffic Trust Pages Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a conversion-oriented public welcome journey, fixed anonymous payment-schedule example, four-step explanation, checklist, and publication-safe schedule screenshot without requiring registration or creating loan data.

**Architecture:** A public read-only `GET /api/demo-loan` builds the approved fixed example through the existing authoritative `buildLoanQuote` domain function. Three public React pages share a focused content layout; the welcome hero links to the demo and the story carousel links to the two educational pages while retaining PWA installation and existing product stories.

**Tech Stack:** TypeScript, React 19, Wouter, TanStack Query, Express, Zod, date-fns, Tailwind CSS, Vitest, Testing Library, Supertest, Vite.

## Global Constraints

- Exact hero headline: «Учёт частного займа без таблиц и споров».
- Exact positioning: «Meloan не выдаёт займы и не подбирает участников. Сервис помогает зафиксировать условия и вести общий график».
- Exact primary CTA: «Посмотреть пример графика» → `/demo-loan`.
- Demo terms are fixed at 120 000 ₽, 18% annually, 12 monthly annuity payments.
- Demo is public, accepts no financial input, creates no database or local-draft records, and uses no personal data.
- First two demo payments are confirmed; the third is explicitly the next expected payment; all later payments are future/neutral.
- Public pages: `/demo-loan`, `/how-it-works`, `/loan-checklist`.
- Checklist is an HTML page only; no PDF and no persisted checkbox state.
- Do not add loan/user counters, editable demo terms, payment providers, or a training-loan wizard.
- Statuses must be communicated by text and icon as well as color; interactive targets are at least 44 px.
- Preserve unrelated untracked files whose names end in ` 2`.
- No production release before full tests, TypeScript, build, mobile visual QA, independent review, backups, and rollback preparation.

---

### Task 1: Fixed Public Demo-Loan Model and Endpoint

**Files:**
- Create: `server/routes/demo-loan.ts`
- Create: `server/routes/demo-loan.test.ts`
- Modify: `server/routes.ts`

**Interfaces:**
- Consumes: `buildLoanQuote(terms: LoanTerms): LoanQuote` from `server/domain/loan-calculator.ts`.
- Produces: `buildDemoLoan(referenceDate?: Date): DemoLoanResponse` and public `GET /api/demo-loan`.
- `DemoLoanResponse` fields: `isDemo`, `principal`, `annualRatePercent`, `termMonths`, `frequency`, `regularPayment`, `totalRepayment`, `totalInterest`, `lenderLabel`, `borrowerLabel`, and `schedule[]` with `index`, `date`, `amount`, `principal`, `interest`, `remaining`, `status`, `confirmedAt`.

- [ ] **Step 1: Write failing domain/route tests**

Create `server/routes/demo-loan.test.ts` with a deterministic clock:

```ts
import { describe, expect, it } from "vitest";
import request from "supertest";
import { createTestApp } from "../test/app-factory";
import { buildDemoLoan, registerDemoLoanRoutes } from "./demo-loan";

describe("public demo loan", () => {
  it("builds the approved anonymous schedule without accepting user terms", () => {
    const demo = buildDemoLoan(new Date("2026-08-03T12:00:00Z"));
    expect(demo).toMatchObject({
      isDemo: true,
      principal: 120_000,
      annualRatePercent: "18",
      termMonths: 12,
      frequency: "monthly",
      lenderLabel: "Займодавец",
      borrowerLabel: "Заёмщик",
    });
    expect(demo.schedule).toHaveLength(12);
    expect(demo.schedule.map((row) => row.status)).toEqual([
      "paid", "paid", "expected", "upcoming", "upcoming", "upcoming",
      "upcoming", "upcoming", "upcoming", "upcoming", "upcoming", "upcoming",
    ]);
    expect(demo.schedule.at(-1)?.remaining).toBe(0);
    expect(demo.schedule.reduce((sum, row) => sum + row.principal, 0)).toBe(120_000);
  });

  it("serves the fixed example publicly and ignores attempted query overrides", async () => {
    const { app } = createTestApp((testApp) => registerDemoLoanRoutes(testApp, () => new Date("2026-08-03T12:00:00Z")));
    const response = await request(app).get("/api/demo-loan?principal=999999&rate=0");
    expect(response.status).toBe(200);
    expect(response.body.principal).toBe(120_000);
    expect(response.body.annualRatePercent).toBe("18");
    expect(response.body.schedule).toHaveLength(12);
  });
});
```

- [ ] **Step 2: Run the test and verify RED**

Run:

```bash
DATABASE_URL=postgresql://test:test@127.0.0.1:5432/test node node_modules/vitest/vitest.mjs run server/routes/demo-loan.test.ts
```

Expected: FAIL because `server/routes/demo-loan.ts` does not exist.

- [ ] **Step 3: Implement the fixed model and read-only route**

In `server/routes/demo-loan.ts`, use `subMonths`, `format`, and `buildLoanQuote`:

```ts
export type DemoPaymentStatus = "paid" | "expected" | "upcoming";

export function buildDemoLoan(referenceDate = new Date()) {
  const startDate = format(subMonths(referenceDate, 2), "yyyy-MM-dd");
  const quote = buildLoanQuote({
    principalMinor: 120_000,
    annualRatePercent: "18",
    termMonths: 12,
    frequency: "monthly",
    startDate,
  });

  return {
    isDemo: true as const,
    principal: 120_000,
    annualRatePercent: "18",
    termMonths: 12,
    frequency: "monthly" as const,
    lenderLabel: "Займодавец",
    borrowerLabel: "Заёмщик",
    regularPayment: quote.regularPaymentMinor,
    totalRepayment: quote.totalRepaymentMinor,
    totalInterest: quote.totalInterestMinor,
    schedule: quote.schedule.map((row) => ({
      index: row.index,
      date: row.date,
      amount: row.amountMinor,
      principal: row.principalMinor,
      interest: row.interestMinor,
      remaining: row.remainingMinor,
      status: row.index < 2
        ? "paid" as const
        : row.index === 2
          ? "expected" as const
          : "upcoming" as const,
      confirmedAt: row.index < 2 ? row.date : null,
    })),
  };
}

export function registerDemoLoanRoutes(app: Express, now = () => new Date()) {
  app.get("/api/demo-loan", (_req, res) => {
    try {
      res.json(buildDemoLoan(now()));
    } catch {
      res.status(503).json({ message: "Демонстрационный график временно недоступен" });
    }
  });
}
```

Import and call `registerDemoLoanRoutes(app)` in `server/routes.ts` next to `registerLoanQuoteRoutes(app)`. Do not place authentication middleware on this route.

- [ ] **Step 4: Run focused tests and TypeScript**

Run:

```bash
DATABASE_URL=postgresql://test:test@127.0.0.1:5432/test node node_modules/vitest/vitest.mjs run server/routes/demo-loan.test.ts server/domain/loan-calculator.test.ts
node node_modules/typescript/bin/tsc
```

Expected: all tests PASS and TypeScript exits 0.

- [ ] **Step 5: Commit**

```bash
git add server/routes/demo-loan.ts server/routes/demo-loan.test.ts server/routes.ts
git commit -m "feat: expose fixed public demo schedule"
```

---

### Task 2: Shared Public Content Layout and Educational Pages

**Files:**
- Create: `client/src/components/public/public-content-layout.tsx`
- Create: `client/src/pages/how-it-works.tsx`
- Create: `client/src/pages/how-it-works.test.tsx`
- Create: `client/src/pages/loan-checklist.tsx`
- Create: `client/src/pages/loan-checklist.test.tsx`
- Modify: `client/src/App.tsx`

**Interfaces:**
- Produces: `PublicContentLayout({ title, eyebrow?, children })` with Meloan brand, safe back-to-home action, one page `h1`, `max-w-md`, and safe-area bottom padding.
- Produces public routes `/how-it-works` and `/loan-checklist`.

- [ ] **Step 1: Write failing page tests**

Tests must assert exact copy, ordered four-step structure, all ten checklist items, legal disclaimer, and both CTA hrefs:

```tsx
render(<HowItWorksPage />);
expect(screen.getByRole("heading", { level: 1, name: "Как работает Meloan" })).toBeVisible();
expect(screen.getAllByRole("listitem")).toHaveLength(4);
expect(screen.getByText(/не выдаёт деньги/i)).toBeVisible();
expect(screen.getByRole("link", { name: "Посмотреть пример графика" })).toHaveAttribute("href", "/demo-loan");
```

```tsx
render(<LoanChecklistPage />);
expect(screen.getByRole("heading", { level: 1, name: "Что согласовать перед частным займом" })).toBeVisible();
expect(screen.getAllByRole("listitem")).toHaveLength(10);
expect(screen.getByText(/не заменяет юридическую консультацию/i)).toBeVisible();
expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
```

- [ ] **Step 2: Run tests and verify RED**

```bash
node node_modules/vitest/vitest.mjs run client/src/pages/how-it-works.test.tsx client/src/pages/loan-checklist.test.tsx
```

Expected: FAIL because pages do not exist.

- [ ] **Step 3: Implement the shared layout and pages**

Use semantic `<ol>` for the four steps and `<ul>` for the checklist. Use `FileCheck2`, `CalendarDays`, `Handshake`, and `History` only as decorative `aria-hidden` icons. CTA links are ordinary anchors so pages remain usable without authenticated application state.

Add to `client/src/App.tsx` before authenticated lender routes:

```tsx
<Route path="/how-it-works" component={HowItWorksPage} />
<Route path="/loan-checklist" component={LoanChecklistPage} />
```

- [ ] **Step 4: Run focused tests and TypeScript**

```bash
node node_modules/vitest/vitest.mjs run client/src/pages/how-it-works.test.tsx client/src/pages/loan-checklist.test.tsx
node node_modules/typescript/bin/tsc
```

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add client/src/components/public/public-content-layout.tsx client/src/pages/how-it-works.tsx client/src/pages/how-it-works.test.tsx client/src/pages/loan-checklist.tsx client/src/pages/loan-checklist.test.tsx client/src/App.tsx
git commit -m "feat: add public loan guidance pages"
```

---

### Task 3: Anonymous Demo Schedule Page

**Files:**
- Create: `client/src/components/demo/demo-schedule-row.tsx`
- Create: `client/src/components/demo/demo-schedule-row.test.tsx`
- Create: `client/src/pages/demo-loan.tsx`
- Create: `client/src/pages/demo-loan.test.tsx`
- Modify: `client/src/App.tsx`

**Interfaces:**
- Consumes: `GET /api/demo-loan` response from Task 1.
- Produces: expandable `DemoScheduleRow` and public `/demo-loan` page.

- [ ] **Step 1: Write failing row and page tests**

Row tests cover confirmed and future states plus disclosure:

```tsx
render(<DemoScheduleRow row={paidRow} />);
expect(screen.getByText("Оплата подтверждена")).toBeVisible();
expect(screen.getByRole("button", { name: "Показать состав платежа №1" })).toHaveAttribute("aria-expanded", "false");
await user.click(screen.getByRole("button", { name: "Показать состав платежа №1" }));
expect(screen.getByText(/Основной долг:/)).toBeVisible();
expect(screen.getByText(/Проценты:/)).toBeVisible();
expect(screen.getByText(/Остаток:/)).toBeVisible();
```

Page tests mock only `fetch` and assert that it performs one GET, renders the demo disclaimer, fixed terms, twelve schedule buttons, totals, anonymous labels, retry-safe error state, and final role links. Assert no `POST`, `PUT`, `PATCH`, or `DELETE` request occurs.

- [ ] **Step 2: Run tests and verify RED**

```bash
node node_modules/vitest/vitest.mjs run client/src/components/demo/demo-schedule-row.test.tsx client/src/pages/demo-loan.test.tsx
```

Expected: FAIL because components do not exist.

- [ ] **Step 3: Implement typed fetching and UI**

Define the response interface in `demo-loan.tsx` matching Task 1. Fetch with TanStack Query:

```ts
const demoQuery = useQuery<DemoLoanResponse>({
  queryKey: ["/api/demo-loan"],
  queryFn: async () => {
    const response = await fetch("/api/demo-loan", { credentials: "omit" });
    if (!response.ok) throw new Error("demo unavailable");
    return response.json();
  },
  staleTime: 60 * 60 * 1000,
  retry: 1,
});
```

Render currency with `toLocaleString("ru-RU")`. The row button is at least `min-h-11`, controls a stable detail id, and has `aria-expanded`/`aria-controls`. The paid marker is green with decorative check plus visible text; the third row says «Следующий платёж»; later rows are neutral with «Платёж ожидается».

On error, render exact heading «Демонстрационный график временно недоступен» plus links to `/how-it-works` and `/`—never synthesize fallback financial values.

Add the `DemoLoanPage` import and `<Route path="/demo-loan" component={DemoLoanPage} />` to `App.tsx` before authenticated lender routes.

- [ ] **Step 4: Run focused tests and TypeScript**

```bash
node node_modules/vitest/vitest.mjs run client/src/components/demo/demo-schedule-row.test.tsx client/src/pages/demo-loan.test.tsx server/routes/demo-loan.test.ts
node node_modules/typescript/bin/tsc
```

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add client/src/components/demo client/src/pages/demo-loan.tsx client/src/pages/demo-loan.test.tsx client/src/App.tsx
git commit -m "feat: add anonymous demo schedule page"
```

---

### Task 4: Linkable Educational Stories

**Files:**
- Modify: `client/src/components/onboarding/story-data.ts`
- Modify: `client/src/components/onboarding/story-carousel.tsx`
- Modify: `client/src/components/onboarding/story-carousel.test.tsx`
- Modify: `client/src/components/onboarding/story-viewer.tsx`

**Interfaces:**
- Extends `StoryItem.cta` already present in story data as the navigation contract.
- Stories with `cta` navigate directly; stories without it keep the existing detail viewer.

- [ ] **Step 1: Update tests to describe the new ordering and link behavior**

Expected ordered titles begin:

```ts
[
  "Как это работает",
  "Что согласовать перед займом",
  "Установить Meloan",
  "Расчёт и единый график",
  "Документы и подтверждения",
  "История платежей",
  "Роль сервиса",
]
```

Assert the first two card actions are links with `/how-it-works` and `/loan-checklist`; installation remains a button opening its viewer; viewer keyboard/swipe tests continue to operate on stories without page CTA.

- [ ] **Step 2: Run the carousel test and verify RED**

```bash
node node_modules/vitest/vitest.mjs run client/src/components/onboarding/story-carousel.test.tsx
```

Expected: FAIL on old titles/order and button roles.

- [ ] **Step 3: Implement linkable stories**

Replace the old `how-it-works` viewer story with:

```ts
{
  id: "how-it-works",
  kind: "product",
  title: "Как это работает",
  summary: "От договорённости до общей истории — четыре шага",
  body: "Четыре шага работы с Meloan.",
  visual: "workflow",
  theme: "indigo",
  cta: { label: "Четыре шага", href: "/how-it-works" },
  priority: 0,
}
```

Add checklist story at priority 1 and move install to priority 2. Shift remaining priorities without changing their copy.

In `StoryCarousel`, render an `<a href={story.cta.href}>` with accessible name `${story.cta.label}: ${story.title}` when `cta` exists; otherwise keep the existing viewer button. Keep focus-arrow handling on both element types by widening refs to `HTMLElement` or a shared `HTMLButtonElement | HTMLAnchorElement` type.

- [ ] **Step 4: Run onboarding tests and TypeScript**

```bash
node node_modules/vitest/vitest.mjs run client/src/components/onboarding/story-carousel.test.tsx client/src/components/onboarding/install-story-action.test.tsx
node node_modules/typescript/bin/tsc
```

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add client/src/components/onboarding/story-data.ts client/src/components/onboarding/story-carousel.tsx client/src/components/onboarding/story-carousel.test.tsx client/src/components/onboarding/story-viewer.tsx
git commit -m "feat: link onboarding stories to public guidance"
```

---

### Task 5: Conversion-Oriented Welcome Hero

**Files:**
- Modify: `client/src/pages/welcome.tsx`
- Modify: `client/src/pages/welcome.test.tsx`

**Interfaces:**
- Consumes: public routes from Tasks 2–3.
- Produces: approved hero CTA and registration-boundary note while preserving existing lender and borrower routes.

- [ ] **Step 1: Update welcome tests for exact conversion copy**

```tsx
const hero = screen.getByRole("region", { name: "О Meloan" });
expect(within(hero).getByRole("heading", { name: "Учёт частного займа без таблиц и споров" })).toBeVisible();
expect(within(hero).getByText("Meloan не выдаёт займы и не подбирает участников. Сервис помогает зафиксировать условия и вести общий график")).toBeVisible();
expect(within(hero).getByRole("link", { name: "Посмотреть пример графика" })).toHaveAttribute("href", "/demo-loan");
expect(screen.getByText("Регистрация понадобится только при создании или подключении к реальному займу")).toBeVisible();
```

Retain tests proving lender routes to `/login`, borrower routes to `/borrower/login`, the role panel is reachable, and there is no horizontal overflow contract at mobile widths.

- [ ] **Step 2: Run the test and verify RED**

```bash
node node_modules/vitest/vitest.mjs run client/src/pages/welcome.test.tsx
```

Expected: FAIL on old hero copy and missing CTA/note.

- [ ] **Step 3: Implement the approved hero**

Keep the current gradient, rounded app-like card, and enlarged logo. Replace heading/body with exact approved strings. Add one high-contrast `<a href="/demo-loan">` styled as a minimum 48 px button. Do not add a second CTA inside the hero.

Place the registration note inside the fixed role panel above the role buttons and set `main` bottom padding to `pb-52`, leaving room for the taller fixed panel on 320 px screens.

- [ ] **Step 4: Run focused tests and TypeScript**

```bash
node node_modules/vitest/vitest.mjs run client/src/pages/welcome.test.tsx client/src/components/onboarding/story-carousel.test.tsx
node node_modules/typescript/bin/tsc
```

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add client/src/pages/welcome.tsx client/src/pages/welcome.test.tsx
git commit -m "feat: add cold traffic welcome journey"
```

---

### Task 6: Publication-Safe PNG and Mobile Visual QA

**Files:**
- Create: `client/public/demo-schedule-preview.png`
- No source modification is planned; any visual defect returns execution to the owning task and its focused test cycle before this task resumes.

**Interfaces:**
- Consumes: rendered `/demo-loan` page.
- Produces: a PNG with no personal data and visual evidence at 320, 375, and 430 px.

- [ ] **Step 1: Start the local production-equivalent app**

Run the app with a non-production database URL only for startup; do not point visual QA at production data:

```bash
DATABASE_URL=postgresql://test:test@127.0.0.1:5432/test npm run dev
```

The demo route does not query PostgreSQL, so the dummy URL is sufficient for this bounded public-page smoke; stop immediately if startup unexpectedly attempts a database mutation.

- [ ] **Step 2: Verify the three mobile viewports**

At 320×700, 375×812, and 430×932 verify:

- `document.documentElement.scrollWidth <= window.innerWidth`;
- hero heading and CTA are fully visible;
- story cards remain horizontally scrollable, not page-overflowing;
- role buttons and registration note are not clipped;
- all 12 demo rows fit the content width;
- expanded row details do not overflow;
- fixed/sticky UI does not obscure the last CTA.

- [ ] **Step 3: Capture the publication PNG**

At 375 px width, open `/demo-loan`, capture a clipped screenshot containing the demo marker, fixed terms, summary totals, and at least the first three schedule rows. Save it exactly as `client/public/demo-schedule-preview.png`.

Inspect the PNG before staging. It must contain no names, phone numbers, emails, database IDs, invitation links, auth state, browser chrome, or real notifications.

- [ ] **Step 4: Add an artifact contract test**

Add to `client/src/pages/demo-loan.test.tsx`:

```ts
import fs from "node:fs";
import path from "node:path";

it("ships the anonymous publication preview", () => {
  const preview = path.resolve(process.cwd(), "client/public/demo-schedule-preview.png");
  expect(fs.existsSync(preview)).toBe(true);
  expect(fs.statSync(preview).size).toBeGreaterThan(10_000);
});
```

- [ ] **Step 5: Run focused tests and commit**

```bash
node node_modules/vitest/vitest.mjs run client/src/pages/demo-loan.test.tsx client/src/pages/welcome.test.tsx
git add client/public/demo-schedule-preview.png client/src/pages/demo-loan.test.tsx
git commit -m "docs: add anonymous demo schedule preview"
```

---

### Task 7: Full Verification, Independent Review, and Safe Release

**Files:**
- Modify only for verified review findings: files from Tasks 1–6 and their tests.

**Interfaces:**
- Produces: reviewed commit, production deployment, live smoke evidence, and rollback references.

- [ ] **Step 1: Run the full local verification suite**

```bash
DATABASE_URL=postgresql://test:test@127.0.0.1:5432/test node node_modules/vitest/vitest.mjs run
node node_modules/typescript/bin/tsc
node node_modules/tsx/dist/cli.mjs script/build.ts
git diff --check
git status --short
```

Expected: all tests PASS, TypeScript/build exit 0, and status contains only intentional files plus the pre-existing untracked ` 2` files and `.superpowers/brainstorm/` artifacts.

- [ ] **Step 2: Request independent code review**

Use `superpowers:requesting-code-review` over the range from `f34bfe7` to the implementation HEAD. Require review of financial-model reuse, public-route access, absence of writes, accessibility, cold-traffic copy, mobile layout, and test quality.

Fix every Critical and Important finding with a failing regression test first, then rerun Step 1.

- [ ] **Step 3: Audit production before mutation**

Verify `meloan.service`, current asset hash, `NRestarts`, disk space, `/var/www/meloan`, server-only `.env.production`, PostgreSQL backup capability, and adjacent `fullfridge.service`/`https://fullfridge.ru/`.

- [ ] **Step 4: Build a commit-only release archive and backups**

Create `git archive` from verified HEAD, record SHA-256, upload to `/tmp`, verify checksum server-side, and create:

- `/var/backups/meloan/<UTC timestamp>/database.dump` with `pg_dump --format=custom`;
- application source/dist/env backup with mode `600` for `.env.production`;
- a named previous application directory for immediate rollback.

- [ ] **Step 5: Stage, verify, and atomically switch**

Extract under `/var/www/meloan-releases/<SHA>-<timestamp>`, copy only server `.env.production`, run:

```bash
NODE_ENV=development npm ci --include=dev
npm run check
NODE_ENV=test DATABASE_URL=postgresql://test:test@127.0.0.1:5432/test npm test
NODE_ENV=production npm run build
```

Only after green staging checks: stop `meloan.service`, rename current to previous, move staged release to `/var/www/meloan`, start `meloan.service`. Automatically restore previous on failed local/public smoke.

- [ ] **Step 6: Verify live behavior and adjacent service**

Confirm:

- `GET https://meloan.ru/` returns the new asset and hero copy;
- `GET https://meloan.ru/api/demo-loan` returns 12 rows and fixed principal `120000`;
- `/demo-loan`, `/how-it-works`, and `/loan-checklist` return the SPA and render in browser;
- no authentication redirect for those routes;
- `meloan.service` is active with `NRestarts=0` and no warning/error journal entries;
- `fullfridge.service` stays active and `https://fullfridge.ru/` returns success.

- [ ] **Step 7: Report release and integration options**

Report deployed SHA, backup directory, previous-directory rollback path, test/build counts, live asset, remaining dependency/bundle warnings, and preserved user files. Then use `superpowers:finishing-a-development-branch` to offer merge, PR, or keep-branch options.
