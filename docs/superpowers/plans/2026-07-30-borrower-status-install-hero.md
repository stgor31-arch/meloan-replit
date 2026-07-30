# Borrower Status, PWA Install, and Welcome Hero Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give borrower schedule rows explicit confirmed/overdue/upcoming states and redesign the Meloan welcome screen as an app-like entry point with adaptive PWA installation guidance.

**Architecture:** Extract the borrower schedule row into a focused presentational component, so status semantics are independently testable without changing the lender view. Keep PWA installation lifecycle in a dedicated hook; static story data only declares that a story uses the installation feature, while the viewer renders the platform-specific action. The welcome page owns only layout, brand sizing, and hero composition.

**Tech Stack:** React 18, TypeScript, Tailwind CSS, Lucide icons, Radix Dialog, Vitest, Testing Library, Vite PWA service worker.

## Global Constraints

- Confirmed borrower payments use a green check and visible `Оплата подтверждена: ДД.ММ.ГГГГ` text.
- Overdue borrower payments use amber styling and visible `Платёж просрочен` text; color alone cannot carry meaning.
- The installation story is the first carousel item.
- Android/Chrome uses the browser installation prompt only after a user click.
- iPhone/iPad uses `Поделиться → На экран «Домой» → Добавить`.
- Installed mode shows `Meloan уже установлено`.
- The hero must not imply Meloan issues loans or add a competing CTA.
- Logo dimensions change from `36×36px` to `54×54px`; product name changes from `20px` to `30px`.
- The fixed `Я даю деньги` and `Я беру деньги` actions remain the only primary role-selection actions.
- Existing carousel snapping, swipe, keyboard navigation, Escape handling, and focus restoration remain unchanged.
- Do not stage or edit unrelated untracked files whose names end in ` 2`.
- Production release restarts only `meloan.service` and smoke-tests the adjacent Full Fridge service.

---

### Task 1: Borrower schedule status component

**Files:**
- Create: `client/src/components/loans/borrower-schedule-item.tsx`
- Create: `client/src/components/loans/borrower-schedule-item.test.tsx`
- Modify: `client/src/pages/borrower/dashboard.tsx:270-306`

**Interfaces:**
- Consumes: `item` with `status`, `date`, `amount`, `principalPart`, `interestPart`, `remainingAfter`, `paidDate`, and `paidAmount`; `index: number`.
- Produces: `BorrowerScheduleItem({ item, index })` rendering one accessible schedule card.

- [ ] **Step 1: Write failing status tests**

```tsx
render(<BorrowerScheduleItem index={0} item={{
  id: "paid-1", status: "paid", date: "2026-07-15",
  paidDate: "2026-07-21", amount: 50_000, paidAmount: 50_000,
  principalPart: 31_871, interestPart: 18_129, remainingAfter: 1_327_802,
}} />);
expect(screen.getByText("Оплата подтверждена: 21.07.2026")).toBeVisible();
expect(screen.getByTestId("schedule-status-marker")).toHaveClass("bg-green-100", "text-green-700");

rerender(<BorrowerScheduleItem index={1} item={{
  id: "late-1", status: "overdue", date: "2026-08-15",
  amount: 50_000, principalPart: 32_296, interestPart: 17_704,
  remainingAfter: 1_295_506,
}} />);
expect(screen.getByText("Платёж просрочен")).toBeVisible();
expect(screen.getByText("15 авг. 2026 г.")).toBeVisible();
expect(screen.getByTestId("schedule-item-borrower-1")).toHaveClass("border-amber-300", "bg-amber-50");
```

Add a third test proving an upcoming row retains a neutral marker with the payment number and planned date. Add a factual-amount test proving `Фактически подтверждено: 45 000 ₽` appears when `paidAmount !== amount`.

- [ ] **Step 2: Run the focused test and verify RED**

Run:

```bash
npm test -- client/src/components/loans/borrower-schedule-item.test.tsx
```

Expected: FAIL because `BorrowerScheduleItem` does not exist.

- [ ] **Step 3: Implement the focused component**

Use one status mapping:

```tsx
const isPaid = item.status === "paid";
const isOverdue = item.status === "overdue";

const cardClass = isPaid
  ? "border-green-200 bg-green-50/40"
  : isOverdue
    ? "border-amber-300 bg-amber-50"
    : "border-border/50 bg-white";

const markerClass = isPaid
  ? "bg-green-100 text-green-700"
  : isOverdue
    ? "bg-amber-200 text-amber-900"
    : "bg-gray-100 text-gray-500";
```

Render `CheckCircle2` only for `paid`; render `index + 1` otherwise. For paid rows, prefer `paidDate` and fall back to the planned date. For unknown statuses, use the neutral presentation.

- [ ] **Step 4: Replace the inline borrower row**

Import `BorrowerScheduleItem` into `client/src/pages/borrower/dashboard.tsx` and replace the existing schedule-map body with:

```tsx
{(loan.schedule || []).map((item: any, index: number) => (
  <BorrowerScheduleItem key={item.id || index} item={item} index={index} />
))}
```

Remove `CheckCircle2` from the dashboard imports only if it has no remaining use.

- [ ] **Step 5: Verify GREEN and commit**

Run:

```bash
npm test -- client/src/components/loans/borrower-schedule-item.test.tsx
npm run check
```

Expected: all focused tests pass and TypeScript exits `0`.

Commit:

```bash
git add client/src/components/loans/borrower-schedule-item.tsx client/src/components/loans/borrower-schedule-item.test.tsx client/src/pages/borrower/dashboard.tsx
git commit -m "feat: clarify borrower payment statuses"
```

---

### Task 2: PWA installation lifecycle hook

**Files:**
- Create: `client/src/hooks/use-pwa-install.ts`
- Create: `client/src/hooks/use-pwa-install.test.tsx`

**Interfaces:**
- Produces:

```ts
export type PwaInstallState = "prompt" | "ios-instructions" | "browser-instructions" | "installed";

export interface PwaInstallController {
  state: PwaInstallState;
  install(): Promise<"accepted" | "dismissed" | "unavailable">;
}

export function usePwaInstall(): PwaInstallController;
```

- [ ] **Step 1: Write failing lifecycle tests**

Create a test harness that renders `state` and calls `install()`. Cover:

```tsx
window.dispatchEvent(new Event("appinstalled"));
expect(screen.getByText("installed")).toBeVisible();
```

For a synthetic `beforeinstallprompt`, define a cancelable event with:

```ts
Object.assign(event, {
  prompt: vi.fn().mockResolvedValue(undefined),
  userChoice: Promise.resolve({ outcome: "accepted", platform: "web" }),
});
```

Verify `preventDefault()` is called, state becomes `prompt`, and `prompt()` is not called until the harness button is clicked. Add dismissed, iOS, generic-browser, and `display-mode: standalone` tests.

- [ ] **Step 2: Run the hook test and verify RED**

Run:

```bash
npm test -- client/src/hooks/use-pwa-install.test.tsx
```

Expected: FAIL because `usePwaInstall` does not exist.

- [ ] **Step 3: Implement guarded detection and event cleanup**

Declare the browser event locally:

```ts
interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}
```

Detection order:

1. `window.matchMedia("(display-mode: standalone)").matches` or `navigator.standalone === true` → `installed`.
2. Captured `beforeinstallprompt` → `prompt`.
3. `/iphone|ipad|ipod/i.test(navigator.userAgent)` → `ios-instructions`.
4. Otherwise → `browser-instructions`.

Register and remove `beforeinstallprompt` and `appinstalled` listeners in `useEffect`. `install()` returns `unavailable` when no prompt is stored, clears the deferred prompt after one use, and does not throw when the user dismisses it.

- [ ] **Step 4: Verify GREEN and commit**

Run:

```bash
npm test -- client/src/hooks/use-pwa-install.test.tsx
npm run check
```

Commit:

```bash
git add client/src/hooks/use-pwa-install.ts client/src/hooks/use-pwa-install.test.tsx
git commit -m "feat: model PWA installation states"
```

---

### Task 3: Installation story and viewer action

**Files:**
- Modify: `client/src/components/onboarding/story-data.ts`
- Modify: `client/src/components/onboarding/story-viewer.tsx`
- Modify: `client/src/components/onboarding/story-carousel.test.tsx`
- Create: `client/src/components/onboarding/install-story-action.tsx`
- Create: `client/src/components/onboarding/install-story-action.test.tsx`

**Interfaces:**
- Extend `StoryVisual` with `"install"`.
- Extend `StoryItem` with `feature?: "pwa-install"`.
- `InstallStoryAction` consumes `PwaInstallController` from Task 2; default production usage calls `usePwaInstall()`.

- [ ] **Step 1: Write failing ordering and state-copy tests**

Update the expected carousel order so the first title is `Установите Meloan` and assert its summary is `Быстрый доступ и уведомления о платежах`.

Add `InstallStoryAction` tests for:

```tsx
expect(screen.getByRole("button", { name: "Установить Meloan" })).toBeVisible();
expect(screen.getByText("Поделиться → На экран «Домой» → Добавить")).toBeVisible();
expect(screen.getByText("Meloan уже установлено")).toBeVisible();
expect(screen.getByText(/меню браузера/i)).toBeVisible();
```

Only the `prompt` state exposes the installation button.

- [ ] **Step 2: Run focused tests and verify RED**

Run:

```bash
npm test -- client/src/components/onboarding/story-carousel.test.tsx client/src/components/onboarding/install-story-action.test.tsx
```

Expected: ordering test fails because `Как работает Meloan` is still first; action test fails because the component is absent.

- [ ] **Step 3: Add the static installation story**

Prepend:

```ts
{
  id: "install-app",
  kind: "product",
  title: "Установите Meloan",
  summary: "Быстрый доступ и уведомления о платежах",
  body: "Добавьте Meloan на экран телефона и открывайте сервис как приложение.",
  visual: "install",
  theme: "indigo",
  feature: "pwa-install",
  priority: 0,
}
```

Map `"install"` to the Lucide `Smartphone` or `Download` icon in `StoryArtwork`.

- [ ] **Step 4: Implement platform-specific action rendering**

`InstallStoryAction` renders:

- `prompt`: primary 48px-tall button `Установить Meloan`;
- `ios-instructions`: visible ordered guidance `Поделиться → На экран «Домой» → Добавить`;
- `browser-instructions`: text explaining installation from the browser menu;
- `installed`: a success block with `CheckCircle2` and `Meloan уже установлено`.

In `StoryViewer`, render `<InstallStoryAction />` directly below the description only when `story.feature === "pwa-install"`. Keep navigation controls, focus restoration, and swipe handlers unchanged.

- [ ] **Step 5: Verify GREEN and regression behavior**

Run:

```bash
npm test -- client/src/components/onboarding/story-carousel.test.tsx client/src/components/onboarding/install-story-action.test.tsx
npm run check
```

Expected: installation tests and all existing carousel navigation tests pass.

- [ ] **Step 6: Commit**

```bash
git add client/src/components/onboarding/story-data.ts client/src/components/onboarding/story-viewer.tsx client/src/components/onboarding/story-carousel.test.tsx client/src/components/onboarding/install-story-action.tsx client/src/components/onboarding/install-story-action.test.tsx
git commit -m "feat: add adaptive Meloan install story"
```

---

### Task 4: App-like hero banner and enlarged brand

**Files:**
- Modify: `client/src/pages/welcome.tsx`
- Modify: `client/src/pages/welcome.test.tsx`

**Interfaces:**
- Consumes existing `StoryCarousel`, authentication state, and fixed role actions.
- Produces a responsive header and a semantic `region` named `О Meloan` containing the hero.

- [ ] **Step 1: Write failing hero and brand tests**

Replace the old responsive-heading expectations with:

```tsx
const hero = screen.getByRole("region", { name: "О Meloan" });
expect(hero).toHaveClass("rounded-3xl", "bg-gradient-to-br");
expect(within(hero).getByRole("heading", {
  name: "Оформляйте договорённости и ведите частные займы",
})).toBeVisible();
expect(within(hero).queryByRole("button")).not.toBeInTheDocument();

expect(screen.getByAltText("Meloan")).toHaveClass("h-[54px]", "w-[54px]");
expect(screen.getByText("Meloan")).toHaveClass("text-[30px]");
```

Retain the parameterized `320`, `375`, and `430` cases. Assert the fixed role panel remains visible and `main` preserves enough bottom padding.

- [ ] **Step 2: Run the welcome test and verify RED**

Run:

```bash
npm test -- client/src/pages/welcome.test.tsx
```

Expected: FAIL because the hero region, copy, logo alt text, and enlarged classes are absent.

- [ ] **Step 3: Implement the enlarged brand**

Change the lockup to:

```tsx
<img src="/logo-shield.png" alt="Meloan" className="h-[54px] w-[54px] shrink-0" />
<p className="text-[30px] font-bold leading-none tracking-tight text-primary">Meloan</p>
<p className="mt-1 text-sm text-slate-500">simple agreements</p>
```

Use a `gap-3` lockup and preserve the logout button.

- [ ] **Step 4: Implement the hero banner**

Use one semantic section:

```tsx
<section
  aria-label="О Meloan"
  className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-blue-700 via-indigo-700 to-violet-800 p-5 text-white shadow-lg"
>
  <FileCheck2 aria-hidden="true" className="absolute -right-4 -top-3 h-28 w-28 rotate-6 text-white/10" />
  <h1 className="relative max-w-[17rem] text-2xl font-bold leading-tight tracking-tight">
    Оформляйте договорённости и ведите частные займы
  </h1>
  <p className="relative mt-3 max-w-[19rem] text-sm leading-5 text-blue-50/90">
    Meloan помогает оформить условия, вести график и сохранять историю. Сервис не выдаёт деньги и не является кредитором.
  </p>
</section>
```

Remove the old uncontained heading and paragraph. Keep the carousel immediately after the banner with a compact `mt-4`.

- [ ] **Step 5: Verify GREEN and commit**

Run:

```bash
npm test -- client/src/pages/welcome.test.tsx client/src/components/onboarding/story-carousel.test.tsx
npm run check
```

Commit:

```bash
git add client/src/pages/welcome.tsx client/src/pages/welcome.test.tsx
git commit -m "feat: make welcome screen feel like an app"
```

---

### Task 5: Full verification, mobile visual QA, and release

**Files:**
- Modify only if verification reveals a defect in files from Tasks 1–4.
- Do not include unrelated ` 2` files.

**Interfaces:**
- Consumes the complete implementation.
- Produces verified local commit(s), a versioned VPS artifact, backup evidence, and production smoke evidence.

- [ ] **Step 1: Run fresh automated gates**

```bash
npm test
npm run check
npm run build
git diff --check
git status --short
```

Expected: all tests pass; TypeScript and build exit `0`; only intentional changes and known unrelated untracked ` 2` files appear.

- [ ] **Step 2: Inspect mobile layouts**

Use the browser against the built or local app at:

- `320×700`;
- `375×812`;
- `430×932`.

At each width verify:

- logo and product name do not overlap logout;
- hero copy is fully visible;
- the installation story is first;
- horizontal carousel scrolling remains possible;
- fixed role actions remain visible;
- no horizontal page overflow exists.

Capture one screenshot per width for release evidence.

- [ ] **Step 3: Inspect borrower schedule states**

Render or access data containing one `paid`, one `overdue`, and one `upcoming` item. Verify:

- paid is green with a check and `Оплата подтверждена`;
- overdue is amber with `Платёж просрочен` and the planned date;
- upcoming is neutral;
- factual confirmed amount appears only when it differs from the scheduled amount.

- [ ] **Step 4: Review and commit any verification-only fixes**

If no fixes were needed, do not create an empty commit. If fixes were needed:

```bash
git add client/src/components/loans/borrower-schedule-item.tsx client/src/components/loans/borrower-schedule-item.test.tsx client/src/pages/borrower/dashboard.tsx client/src/hooks/use-pwa-install.ts client/src/hooks/use-pwa-install.test.tsx client/src/components/onboarding/story-data.ts client/src/components/onboarding/story-viewer.tsx client/src/components/onboarding/story-carousel.test.tsx client/src/components/onboarding/install-story-action.tsx client/src/components/onboarding/install-story-action.test.tsx client/src/pages/welcome.tsx client/src/pages/welcome.test.tsx
git commit -m "fix: polish Meloan mobile onboarding states"
```

- [ ] **Step 5: Create and verify a versioned release artifact**

Create a `git archive` from the verified HEAD, calculate SHA-256, upload it to the VPS, and verify the received checksum before extraction. Do not transfer `.env.production`, `node_modules`, local build output, or untracked files.

- [ ] **Step 6: Back up and stage on VPS**

Before cutover:

```bash
pg_dump "$DATABASE_URL" --format=custom --file="/var/backups/meloan/db-$BACKUP_TS.dump"
tar -czf "/var/backups/meloan/app-$BACKUP_TS.tar.gz" -C /var/www meloan
```

Set `RELEASE_SHA` to the verified twelve-character commit identifier and extract to `/var/www/meloan-releases/$RELEASE_SHA`. Copy `.env.production` with mode `600`, then run:

```bash
npm ci --no-audit --no-fund
npm run check
npm test
npm run build
```

Do not stop the live service unless all staging gates pass.

- [ ] **Step 7: Cut over only Meloan and smoke both applications**

Stop only `meloan.service`, switch the versioned directory, start only `meloan.service`, and verify:

```bash
systemctl is-active meloan.service fullfridge.service nginx postgresql
curl -fsS -o /dev/null -w '%{http_code}\n' https://meloan.ru/
curl -fsS -o /dev/null -w '%{http_code}\n' https://fullfridge.ru/
systemctl show meloan.service fullfridge.service -p NRestarts
journalctl -u meloan.service --since '10 minutes ago' --no-pager
```

Expected: all services active, both sites return `200`, both application services report `NRestarts=0`, and Meloan logs contain no new fatal error.
