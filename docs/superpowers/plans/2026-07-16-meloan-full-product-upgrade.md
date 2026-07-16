# Meloan Full Product Upgrade Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Последовательно превратить Meloan в устойчивую PWA для полного жизненного цикла частного займа с прозрачными расчётами, версиями документов, безопасными приглашениями, платежами, двумя стратегиями досрочного погашения и тарифами без оплаты.

**Architecture:** Express и PostgreSQL остаются серверным источником истины. Финансовая логика, state machine займа, приглашения, документы, согласия, платежи и аудит выделяются из `server/storage.ts` в отдельные доменные модули; React-клиент потребляет типизированные API и строится вокруг маршрутов кредитора и заёмщика. Изменения выпускаются релизами A–F, каждый из которых отдельно тестируется и может быть откатан.

**Tech Stack:** TypeScript 5.6, React 19, Wouter, TanStack Query, Zustand, Express 4, PostgreSQL, Drizzle ORM, Zod, Vite 7, Vitest, Supertest, Testing Library, Playwright, Web Push, Service Worker.

## Global Constraints

- Production-база не заменяется локальной; перед каждой production-миграцией обязателен backup и проверенный план отката.
- GitHub, локальная папка и VPS должны иметь зафиксированный source of truth до первого релиза.
- Сервер является единственным источником истины для сумм, статусов, графиков, документов и подтверждённых платежей.
- Деньги хранятся и вычисляются в целых минимальных единицах; процентная ставка хранится как точный decimal.
- Для увеличенного или досрочного платежа доступны только `reduce_term` и `reduce_payment`.
- Изменение условий, графика или документа создаёт новую версию и не переписывает историю.
- Номер телефона не является самостоятельной авторизацией заёмщика.
- Тарифы проектируются без подключения оплаты; существующие возможности пользователей не ограничиваются внезапно.
- Юридические документы являются рабочими проектами до проверки российским юристом.
- Не добавлять рейтинг сторон и автоматическое начисление штрафов в этот объём.
- Критические операции должны быть идемпотентны и устойчивы к повторному нажатию.
- Каждый task завершается тестами и отдельным коммитом.

---

## File Map

### Новые серверные модули

- `server/domain/money.ts` — безопасные денежные операции и округление.
- `server/domain/loan-calculator.ts` — расчёт платежа и построение графика.
- `server/domain/loan-state.ts` — допустимые переходы состояний.
- `server/domain/payment-recalculation.ts` — две стратегии досрочного платежа.
- `server/domain/invitations.ts` — генерация, хеширование и проверка токенов.
- `server/domain/documents.ts` — версии документов и snapshot данных.
- `server/domain/consents.ts` — фиксация согласий по версиям.
- `server/domain/audit.ts` — неизменяемые события займа.
- `server/domain/idempotency.ts` — защита критических POST-команд.
- `server/services/loan-service.ts` — orchestration создания и изменения займа.
- `server/services/payment-service.ts` — запрос, подтверждение и пересчёт платежа.
- `server/services/notification-service.ts` — внутренняя лента и push.
- `server/middleware/authorization.ts` — доступ кредитора и заёмщика к займу.
- `server/middleware/rate-limit.ts` — ограничения публичных invite endpoints.

### Новые API-модули

- `server/routes/profile.ts`
- `server/routes/loans.ts`
- `server/routes/invitations.ts`
- `server/routes/payments.ts`
- `server/routes/documents.ts`
- `server/routes/notifications.ts`
- `server/routes/account.ts`

`server/routes.ts` после переноса только регистрирует эти модули.

### Новые клиентские модули

- `client/src/lib/loan-status.ts`
- `client/src/lib/query-keys.ts`
- `client/src/lib/draft-storage.ts`
- `client/src/lib/service-worker-updates.ts`
- `client/src/components/product/*`
- `client/src/components/navigation/*`
- `client/src/pages/legal/*`
- `client/src/pages/master/create-loan/*`
- `client/src/pages/master/loans.tsx`
- `client/src/pages/master/documents.tsx`
- `client/src/pages/master/settings.tsx`
- `client/src/pages/borrower/overview.tsx`
- `client/src/pages/borrower/payments.tsx`
- `client/src/pages/borrower/documents.tsx`
- `client/src/pages/support.tsx`
- `client/src/pages/offline.tsx`

### Тесты

- `server/domain/*.test.ts`
- `server/routes/*.test.ts`
- `server/services/*.test.ts`
- `client/src/**/*.test.tsx`
- `e2e/*.spec.ts`

---

## Release A — фундамент

### Task 1: Зафиксировать source of truth и production baseline

**Files:**
- Create: `docs/operations/meloan-source-baseline.md`
- Create: `docs/operations/meloan-release-checklist.md`
- Modify: `.gitignore`

**Interfaces:**
- Consumes: текущий Git checkout, GitHub `origin/main`, SSH/VPS state.
- Produces: зафиксированные commit SHA, deploy path, service name, nginx site, asset hashes, backup/rollback commands.

- [ ] **Step 1: Исключить локальные package-store артефакты**

Добавить в `.gitignore`:

```gitignore
.pnpm-store/
```

- [ ] **Step 2: Зафиксировать локальный и GitHub baseline**

Run:

```bash
git status -sb
git remote -v
git fetch origin --prune
git rev-parse HEAD
git rev-parse origin/main
git log --oneline --decorate -10
```

Expected: SHA и расхождения записаны в `docs/operations/meloan-source-baseline.md`.

- [ ] **Step 3: Зафиксировать VPS baseline без вывода секретов**

Run on VPS:

```bash
systemctl status meloan --no-pager
systemctl cat meloan
git -C /path/to/meloan status -sb
git -C /path/to/meloan rev-parse HEAD
sha256sum /path/to/meloan/dist/public/assets/*
curl -fsSIL https://meloan.ru/
curl -fsSL https://meloan.ru/manifest.json
```

Expected: deploy path и service подставлены из `systemctl cat`; секреты и `.env.production` в документ не копируются.

- [ ] **Step 4: Описать backup и rollback**

Документ должен содержать точные команды:

```bash
pg_dump "$DATABASE_URL" --format=custom --file="/var/backups/meloan-$(date +%F-%H%M).dump"
tar -C /var/www -czf "/var/backups/meloan-app-$(date +%F-%H%M).tgz" meloan
systemctl restart meloan
curl -fsS https://meloan.ru/ >/dev/null
```

- [ ] **Step 5: Проверить документ**

Run:

```bash
rg -n "HEAD|origin/main|VPS|deploy|service|backup|rollback|meloan.ru" docs/operations/meloan-source-baseline.md docs/operations/meloan-release-checklist.md
git diff --check
```

Expected: все секции присутствуют, whitespace errors отсутствуют.

- [ ] **Step 6: Commit**

```bash
git add .gitignore docs/operations
git commit -m "docs: record Meloan release baseline"
```

### Task 2: Добавить тестовый фундамент

**Files:**
- Modify: `package.json`
- Modify: `package-lock.json`
- Modify: `vite.config.ts`
- Create: `vitest.config.ts`
- Create: `vitest.setup.ts`
- Create: `playwright.config.ts`
- Create: `server/test/app-factory.ts`
- Create: `server/test/database.ts`
- Create: `client/src/test/render.tsx`
- Create: `e2e/smoke.spec.ts`

**Interfaces:**
- Produces: `npm run test`, `npm run test:server`, `npm run test:client`, `npm run test:e2e`.

- [ ] **Step 1: Добавить scripts**

```json
{
  "test": "vitest run",
  "test:server": "vitest run server",
  "test:client": "vitest run client",
  "test:e2e": "playwright test",
  "test:watch": "vitest"
}
```

- [ ] **Step 2: Установить devDependencies**

Run:

```bash
npm install -D vitest @vitest/coverage-v8 supertest @types/supertest jsdom @testing-library/react @testing-library/jest-dom @testing-library/user-event @playwright/test
```

Expected: lockfile обновлён без изменения runtime dependencies.

- [ ] **Step 3: Создать минимальный smoke test**

```ts
import { test, expect } from "@playwright/test";

test("public home loads", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle(/Meloan/);
});
```

- [ ] **Step 4: Запустить проверки**

```bash
npm run check
npm run test
npm run build
```

Expected: все команды завершаются exit code 0.

- [ ] **Step 5: Commit**

```bash
git add package.json package-lock.json vite.config.ts vitest.config.ts vitest.setup.ts playwright.config.ts server/test client/src/test e2e
git commit -m "test: add Meloan test harness"
```

### Task 3: Выделить и зафиксировать финансовый расчёт

**Files:**
- Create: `server/domain/money.ts`
- Create: `server/domain/loan-calculator.ts`
- Create: `server/domain/loan-calculator.test.ts`
- Modify: `server/storage.ts`
- Modify: `client/src/lib/loanCalculator.ts`

**Interfaces:**
- Produces:

```ts
type PaymentFrequency = "once" | "monthly" | "weekly" | "daily";

interface LoanTerms {
  principalMinor: number;
  annualRatePercent: string;
  termMonths: number;
  frequency: PaymentFrequency;
  startDate: string;
  firstPaymentDate?: string;
}

interface ScheduleRow {
  index: number;
  date: string;
  amountMinor: number;
  principalMinor: number;
  interestMinor: number;
  remainingMinor: number;
}

function buildLoanQuote(terms: LoanTerms): {
  regularPaymentMinor: number;
  totalRepaymentMinor: number;
  totalInterestMinor: number;
  schedule: ScheduleRow[];
};
```

- [ ] **Step 1: Написать regression tests**

Покрыть:

```ts
it("builds zero-interest monthly schedule");
it("builds annuity monthly schedule with exact zero remainder");
it("supports weekly schedule");
it("supports daily schedule");
it("supports one-time repayment");
it("adjusts final payment for rounding");
it("rejects non-positive principal");
it("rejects rate outside 0..100");
```

- [ ] **Step 2: Убедиться, что tests падают**

```bash
npm run test:server -- server/domain/loan-calculator.test.ts
```

Expected: FAIL because module does not exist.

- [ ] **Step 3: Реализовать точные функции**

`money.ts`:

```ts
export function assertMinorUnits(value: number): number {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new Error("Money must be a non-negative safe integer");
  }
  return value;
}
```

`loan-calculator.ts` использует только integer minor units для денег и decimal parsing для ставки.

- [ ] **Step 4: Перевести storage на новый модуль**

Удалить дублирующие `buildAmortizationSchedule`, `getRatePerPeriod` и клиентские authoritative calculations. Клиент может вызывать preview API либо использовать shared display helper, но не формировать сохраняемый график.

- [ ] **Step 5: Запустить regression suite**

```bash
npm run test:server -- server/domain/loan-calculator.test.ts
npm run check
```

Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add server/domain server/storage.ts client/src/lib/loanCalculator.ts
git commit -m "refactor: centralize loan calculations"
```

### Task 4: Ввести state machine, локализацию статусов и единый logout

**Files:**
- Create: `server/domain/loan-state.ts`
- Create: `server/domain/loan-state.test.ts`
- Create: `client/src/lib/loan-status.ts`
- Create: `client/src/lib/loan-status.test.ts`
- Modify: `shared/schema.ts`
- Modify: `client/src/components/layout.tsx`
- Modify: `client/src/pages/master/dashboard.tsx`
- Modify: `client/src/pages/master/loan-details.tsx`
- Modify: `client/src/lib/queryClient.ts`
- Modify: `client/src/lib/store.ts`

**Interfaces:**
- Produces:

```ts
type LoanStatus =
  | "draft"
  | "invitation_sent"
  | "invitation_viewed"
  | "awaiting_borrower_confirmation"
  | "terms_confirmed"
  | "awaiting_disbursement"
  | "awaiting_receipt_confirmation"
  | "active"
  | "overdue"
  | "closed"
  | "rejected"
  | "cancelled"
  | "change_requested";

function assertLoanTransition(from: LoanStatus, to: LoanStatus): void;
function getLoanStatusPresentation(status: LoanStatus): {
  label: string;
  tone: "neutral" | "info" | "success" | "warning" | "danger";
};
```

- [ ] **Step 1: Написать tests переходов**

Разрешить только переходы из утверждённого lifecycle; проверить, что `closed -> active` и `cancelled -> active` запрещены.

- [ ] **Step 2: Создать DB migration**

Run:

```bash
npx drizzle-kit generate --name expand-loan-statuses
```

Expected: migration добавляет новые enum values без удаления существующих.

- [ ] **Step 3: Реализовать локализацию**

Пример:

```ts
export const LOAN_STATUS_PRESENTATION = {
  awaiting_borrower_confirmation: { label: "Ожидает подтверждения заёмщика", tone: "info" },
  active: { label: "Активен", tone: "success" },
  overdue: { label: "Есть просрочка", tone: "danger" },
  closed: { label: "Погашен", tone: "neutral" },
} satisfies Record<LoanStatus, StatusPresentation>;
```

- [ ] **Step 4: Унифицировать logout**

Создать `logout()`:

```ts
await fetch("/api/logout", { credentials: "include" });
queryClient.clear();
useStore.getState().resetSession();
window.location.assign("/");
```

Все кнопки выхода используют эту функцию.

- [ ] **Step 5: Проверить**

```bash
npm run test -- server/domain/loan-state.test.ts client/src/lib/loan-status.test.ts
npm run check
```

- [ ] **Step 6: Commit**

```bash
git add shared/schema.ts migrations server/domain client/src
git commit -m "feat: add loan state machine and localized statuses"
```

---

## Release B — вход, доверие и документы

### Task 5: Ввести дизайн-токены и продуктовые компоненты

**Files:**
- Modify: `client/src/index.css`
- Modify: `client/index.html`
- Modify: `client/public/manifest.json`
- Create: `client/src/components/product/status-badge.tsx`
- Create: `client/src/components/product/financial-summary.tsx`
- Create: `client/src/components/product/action-card.tsx`
- Create: `client/src/components/product/trust-block.tsx`
- Create: `client/src/components/product/empty-state.tsx`
- Create: `client/src/components/product/error-state.tsx`
- Create: `client/src/components/product/legal-consent.tsx`
- Create: `client/src/components/product/*.test.tsx`

**Interfaces:**
- Produces reusable product primitives with explicit props and no API calls.

- [ ] **Step 1: Написать component tests**

Проверить:

- статус имеет текст, не только цвет;
- `FinancialSummary` форматирует minor units;
- `ActionCard` имеет один primary action;
- `LegalConsent` связывает checkbox и document link.

- [ ] **Step 2: Перевести primary на голубой Meloan**

В `:root`:

```css
--primary: 202 68% 54%;
--primary-foreground: 0 0% 100%;
--warning: 35 92% 55%;
--success: 145 55% 42%;
```

Обновить `theme-color` и manifest тем же brand color.

- [ ] **Step 3: Исправить viewport**

```html
<meta name="viewport" content="width=device-width, initial-scale=1">
```

- [ ] **Step 4: Проверить a11y**

```bash
npm run test:client
npm run check
```

- [ ] **Step 5: Commit**

```bash
git add client/src/index.css client/index.html client/public/manifest.json client/src/components/product
git commit -m "feat: add Meloan product design system"
```

### Task 6: Перестроить публичную главную и навигацию

**Files:**
- Modify: `client/src/pages/welcome.tsx`
- Modify: `client/src/App.tsx`
- Modify: `client/src/components/layout.tsx`
- Create: `client/src/components/navigation/master-nav.tsx`
- Create: `client/src/components/navigation/borrower-nav.tsx`
- Create: `client/src/components/navigation/safe-back-button.tsx`
- Create: `client/src/pages/support.tsx`
- Create: `client/src/pages/welcome.test.tsx`
- Create: `client/src/components/navigation/*.test.tsx`

**Interfaces:**
- Produces routes `/support`, route-aware back destinations and separate role navigation.

- [ ] **Step 1: Написать tests главной**

Проверить наличие:

```text
Частные займы с понятными условиями и историей платежей
Я даю деньги
Я беру деньги
Как работает Meloan
```

Проверить отсутствие likes/comments и главного tariff banner.

- [ ] **Step 2: Реализовать безопасные возвраты**

```ts
const SAFE_BACK_ROUTES: Record<string, string> = {
  "/master/create-loan": "/master/loans",
  "/master/profile": "/master/dashboard",
  "/borrower/login": "/",
};
```

Для динамических маршрутов использовать match helper.

- [ ] **Step 3: Переименовать поддержку**

Удалить глобальную кнопку «Связаться с разработчиком». Добавить «Поддержка Meloan» в profile/help routes.

- [ ] **Step 4: Проверить**

```bash
npm run test:client -- client/src/pages/welcome.test.tsx client/src/components/navigation
npm run test:e2e -- e2e/smoke.spec.ts
```

- [ ] **Step 5: Commit**

```bash
git add client/src
git commit -m "feat: rebuild public onboarding and navigation"
```

### Task 7: Добавить версии юридических документов и согласия

**Files:**
- Modify: `shared/schema.ts`
- Create: `server/domain/documents.ts`
- Create: `server/domain/consents.ts`
- Create: `server/routes/documents.ts`
- Create: `server/domain/documents.test.ts`
- Create: `server/routes/documents.test.ts`
- Create: `client/src/pages/legal/terms.tsx`
- Create: `client/src/pages/legal/privacy.tsx`
- Create: `client/src/pages/legal/personal-data-consent.tsx`
- Create: `client/src/pages/legal/electronic-interaction.tsx`
- Create: `client/src/pages/legal/data-retention.tsx`
- Create: `client/src/pages/legal/cookies.tsx`
- Create: `client/src/pages/legal/support-policy.tsx`
- Create: `client/src/pages/legal/service-role.tsx`
- Create: `client/src/content/legal/*.md`
- Modify: `client/src/App.tsx`

**Interfaces:**
- Produces:

```ts
interface DocumentVersion {
  id: string;
  type: string;
  version: string;
  contentHash: string;
  publishedAt: Date;
  status: "draft" | "published" | "retired";
}

interface ConsentRecord {
  id: string;
  subjectType: "user" | "borrower";
  subjectId: string;
  loanId: string | null;
  documentVersionId: string;
  acceptedAt: Date;
  contextJson: unknown;
}
```

- [ ] **Step 1: Написать tests**

Проверить, что опубликованная версия не редактируется и consent всегда ссылается на конкретную версию.

- [ ] **Step 2: Расширить schema**

Добавить `document_versions` и `consent_records`; создать migration:

```bash
npx drizzle-kit generate --name add-document-versions-and-consents
```

- [ ] **Step 3: Добавить API**

```text
GET  /api/documents/:type/current
GET  /api/documents/:type/:version
POST /api/consents
GET  /api/account/consents
```

- [ ] **Step 4: Добавить черновики документов**

Каждый Markdown-файл содержит шапку:

```markdown
> Рабочий проект. Требует проверки российским юристом перед публикацией.
```

- [ ] **Step 5: Проверить**

```bash
npm run test:server -- server/domain/documents.test.ts server/routes/documents.test.ts
npm run check
```

- [ ] **Step 6: Commit**

```bash
git add shared/schema.ts migrations server client/src/pages/legal client/src/content/legal
git commit -m "feat: add versioned legal documents and consents"
```

### Task 8: Разделить профиль на этапы и добавить data safety

**Files:**
- Modify: `shared/schema.ts`
- Modify: `client/src/pages/master/profile.tsx`
- Create: `client/src/pages/master/profile/basic-step.tsx`
- Create: `client/src/pages/master/profile/document-step.tsx`
- Create: `client/src/pages/master/profile/payment-step.tsx`
- Create: `client/src/pages/master/profile/security-panel.tsx`
- Create: `server/routes/profile.ts`
- Create: `server/routes/account.ts`
- Create: `client/src/pages/master/profile.test.tsx`
- Create: `server/routes/profile.test.ts`

**Interfaces:**
- Produces `profileCompletion` and account data endpoints.

- [ ] **Step 1: Написать failing tests**

Проверить:

- профиль сохраняется по этапам;
- паспортный блок содержит пояснение;
- незаполненный обязательный профиль блокирует отправку, а не создание черновика;
- download/delete requests требуют сессию.

- [ ] **Step 2: Расширить profile schema**

Добавить структурированные поля вместо единственного `paymentInfo`; старое поле временно читать как fallback до data migration.

- [ ] **Step 3: Добавить API**

```text
PATCH /api/my-profile/basic
PATCH /api/my-profile/documents
PATCH /api/my-profile/payment
GET   /api/account/export
POST  /api/account/delete-request
POST  /api/account/logout-all
```

- [ ] **Step 4: Реализовать UI**

Каждый этап имеет Save/Continue, trust text и document links.

- [ ] **Step 5: Проверить**

```bash
npm run test -- client/src/pages/master/profile.test.tsx server/routes/profile.test.ts
npm run check
```

- [ ] **Step 6: Commit**

```bash
git add shared/schema.ts migrations server/routes client/src/pages/master/profile*
git commit -m "feat: add guided lender profile and data controls"
```

---

## Release C — создание займа

### Task 9: Добавить quote API и мастер создания

**Files:**
- Create: `server/routes/loan-quotes.ts`
- Create: `server/routes/loan-quotes.test.ts`
- Create: `client/src/pages/master/create-loan/index.tsx`
- Create: `client/src/pages/master/create-loan/borrower-step.tsx`
- Create: `client/src/pages/master/create-loan/terms-step.tsx`
- Create: `client/src/pages/master/create-loan/quote-step.tsx`
- Create: `client/src/pages/master/create-loan/schedule-step.tsx`
- Create: `client/src/pages/master/create-loan/review-step.tsx`
- Create: `client/src/pages/master/create-loan/create-loan.test.tsx`
- Modify: `client/src/lib/api.ts`
- Modify: `client/src/App.tsx`
- Delete: `client/src/pages/master/create-loan.tsx`

**Interfaces:**
- Produces:

```text
POST /api/loan-quotes
```

Request:

```ts
interface CreateLoanQuoteRequest {
  amountMinor: number;
  termMonths: number;
  annualRatePercent: string;
  frequency: PaymentFrequency;
  startDate: string;
  firstPaymentDate?: string;
}
```

Response: `buildLoanQuote()` result plus human-readable dates.

- [ ] **Step 1: Написать API tests**

Проверить valid quote, invalid amount, invalid rate, impossible first-payment date and exact final zero remainder.

- [ ] **Step 2: Реализовать endpoint**

Endpoint валидирует Zod schema и вызывает `buildLoanQuote`.

- [ ] **Step 3: Написать UI tests**

Проверить ручной ввод, быстрые сроки, debounce preview, total repayment, overpayment и открытие полного графика.

- [ ] **Step 4: Реализовать мастер**

Состояние мастера:

```ts
interface CreateLoanDraft {
  borrower: { name: string; phone: string; note: string };
  terms: CreateLoanQuoteRequest;
  quote: LoanQuote | null;
  acceptedReview: boolean;
}
```

- [ ] **Step 5: Проверить**

```bash
npm run test -- server/routes/loan-quotes.test.ts client/src/pages/master/create-loan/create-loan.test.tsx
npm run check
```

- [ ] **Step 6: Commit**

```bash
git add server/routes client/src/pages/master/create-loan client/src/lib/api.ts client/src/App.tsx
git commit -m "feat: add transparent loan creation wizard"
```

### Task 10: Добавить серверные черновики и идемпотентное создание

**Files:**
- Modify: `shared/schema.ts`
- Create: `server/domain/idempotency.ts`
- Create: `server/domain/idempotency.test.ts`
- Create: `server/services/loan-service.ts`
- Create: `server/services/loan-service.test.ts`
- Create: `server/routes/loans.ts`
- Create: `client/src/lib/draft-storage.ts`
- Create: `client/src/lib/draft-storage.test.ts`

**Interfaces:**
- Produces:

```text
POST   /api/loan-drafts
PATCH  /api/loan-drafts/:id
GET    /api/loan-drafts/:id
DELETE /api/loan-drafts/:id
POST   /api/loans
```

`POST /api/loans` требует `Idempotency-Key`.

- [ ] **Step 1: Написать tests**

Проверить, что два POST с одинаковым key возвращают один loan id; черновик не создаёт schedule, documents или invitation.

- [ ] **Step 2: Добавить tables**

Добавить `loan_drafts` и `idempotency_keys`; создать migration.

- [ ] **Step 3: Реализовать local fallback**

```ts
export function saveLocalLoanDraft(draft: CreateLoanDraft): void;
export function loadLocalLoanDraft(): CreateLoanDraft | null;
export function clearLocalLoanDraft(): void;
```

- [ ] **Step 4: Проверить**

```bash
npm run test -- server/domain/idempotency.test.ts server/services/loan-service.test.ts client/src/lib/draft-storage.test.ts
```

- [ ] **Step 5: Commit**

```bash
git add shared/schema.ts migrations server client/src/lib/draft-storage*
git commit -m "feat: add loan drafts and idempotent creation"
```

---

## Release D — приглашение и подтверждение

### Task 11: Добавить безопасные приглашения и отказ от phone-only lookup

**Files:**
- Modify: `shared/schema.ts`
- Create: `server/domain/invitations.ts`
- Create: `server/domain/invitations.test.ts`
- Create: `server/routes/invitations.ts`
- Create: `server/routes/invitations.test.ts`
- Create: `server/middleware/rate-limit.ts`
- Modify: `client/src/pages/borrower/invite.tsx`
- Modify: `client/src/pages/borrower/login.tsx`
- Modify: `client/src/lib/api.ts`

**Interfaces:**
- Produces:

```text
POST /api/loans/:id/invitations
GET  /api/invitations/:token
POST /api/invitations/:token/view
POST /api/invitations/:token/revoke
POST /api/invitations/lookup-code
```

- [ ] **Step 1: Написать security tests**

Проверить:

- в DB хранится token hash;
- expired/revoked token возвращает 410;
- неизвестный token возвращает одинаковый публичный ответ;
- rate limit срабатывает на code lookup;
- phone lookup не возвращает полный займ без подтверждённого token/code.

- [ ] **Step 2: Добавить `loan_invitations`**

Поля: `loanId`, `tokenHash`, `shortCodeHash`, `expiresAt`, `revokedAt`, `viewedAt`, `createdAt`.

- [ ] **Step 3: Реализовать token generation**

```ts
const token = randomBytes(32).toString("base64url");
const tokenHash = createHash("sha256").update(token).digest("hex");
```

- [ ] **Step 4: Перестроить borrower entry**

Magic link открывает конкретное приглашение. Телефон и код остаются резервной проверкой.

- [ ] **Step 5: Проверить**

```bash
npm run test:server -- server/domain/invitations.test.ts server/routes/invitations.test.ts
npm run check
```

- [ ] **Step 6: Commit**

```bash
git add shared/schema.ts migrations server client/src/pages/borrower client/src/lib/api.ts
git commit -m "feat: add secure borrower invitations"
```

### Task 12: Добавить версии условий, подтверждение и выдачу денег

**Files:**
- Modify: `shared/schema.ts`
- Modify: `server/domain/documents.ts`
- Create: `server/services/acceptance-service.ts`
- Create: `server/services/acceptance-service.test.ts`
- Modify: `server/routes/invitations.ts`
- Create: `client/src/pages/borrower/invite/terms.tsx`
- Create: `client/src/pages/borrower/invite/schedule.tsx`
- Create: `client/src/pages/borrower/invite/documents.tsx`
- Create: `client/src/pages/borrower/invite/confirmation.tsx`
- Modify: `client/src/pages/master/loan-details.tsx`

**Interfaces:**
- Produces:

```text
POST /api/invitations/:token/request-change
POST /api/invitations/:token/reject
POST /api/invitations/:token/accept
POST /api/loans/:id/disbursements
POST /api/loans/:id/disbursements/:disbursementId/confirm-receipt
```

- [ ] **Step 1: Написать lifecycle tests**

Проверить:

- accept фиксирует версии документов и consent;
- изменение условий инвалидирует старое invitation;
- accept не активирует займ;
- только подтверждённая выдача переводит займ в `active`.

- [ ] **Step 2: Добавить tables**

`loan_versions`, `schedule_versions`, `loan_document_snapshots`, `loan_disbursements`.

- [ ] **Step 3: Реализовать acceptance transaction**

Одна DB transaction:

```text
validate invitation
→ validate current loan version
→ insert borrower data
→ insert consents
→ snapshot documents
→ transition to terms_confirmed
```

- [ ] **Step 4: Реализовать disbursement transaction**

Кредитор фиксирует выдачу, заёмщик подтверждает получение, state machine переводит займ в `active`.

- [ ] **Step 5: Проверить**

```bash
npm run test:server -- server/services/acceptance-service.test.ts
npm run test:client -- client/src/pages/borrower/invite
```

- [ ] **Step 6: Commit**

```bash
git add shared/schema.ts migrations server client/src/pages/borrower client/src/pages/master/loan-details.tsx
git commit -m "feat: add versioned acceptance and disbursement"
```

---

## Release E — кабинеты и платежи

### Task 13: Перестроить кабинеты вокруг действий

**Files:**
- Modify: `client/src/pages/master/dashboard.tsx`
- Create: `client/src/pages/master/loans.tsx`
- Create: `client/src/pages/master/documents.tsx`
- Create: `client/src/pages/master/settings.tsx`
- Create: `client/src/pages/borrower/overview.tsx`
- Create: `client/src/pages/borrower/payments.tsx`
- Create: `client/src/pages/borrower/documents.tsx`
- Modify: `client/src/App.tsx`
- Create: `server/routes/dashboard.ts`
- Create: `server/routes/dashboard.test.ts`
- Create: `client/src/pages/master/dashboard.test.tsx`

**Interfaces:**
- Produces:

```text
GET /api/dashboard/lender
GET /api/dashboard/borrower/:accessToken
```

Responses содержат `requiredActions`, `upcomingPayments`, `activeLoans`, `summary`.

- [ ] **Step 1: Написать API tests**

Проверить сортировку: просрочка → ожидающее подтверждение → ближайшая дата.

- [ ] **Step 2: Написать UI tests**

Проверить, что required actions выше тарифов и аналитики, empty state содержит «Создать первый займ», raw statuses отсутствуют.

- [ ] **Step 3: Реализовать dashboard projection**

Не вычислять приоритеты на клиенте; сервер возвращает готовые action models.

- [ ] **Step 4: Удалить ранний upsell**

Убрать `Подбери тариф` и большую locked analytics card из верхней части dashboard.

- [ ] **Step 5: Проверить**

```bash
npm run test -- server/routes/dashboard.test.ts client/src/pages/master/dashboard.test.tsx
npm run test:e2e
```

- [ ] **Step 6: Commit**

```bash
git add server/routes/dashboard* client/src
git commit -m "feat: rebuild lender and borrower dashboards"
```

### Task 14: Реализовать платежи и ровно две стратегии пересчёта

**Files:**
- Modify: `shared/schema.ts`
- Create: `server/domain/payment-recalculation.ts`
- Create: `server/domain/payment-recalculation.test.ts`
- Create: `server/services/payment-service.ts`
- Create: `server/services/payment-service.test.ts`
- Create: `server/routes/payments.ts`
- Create: `server/routes/payments.test.ts`
- Modify: `server/storage.ts`
- Modify: `client/src/pages/master/loan-details.tsx`
- Modify: `client/src/pages/borrower/payments.tsx`

**Interfaces:**
- Produces:

```ts
type OverpaymentStrategy = "reduce_term" | "reduce_payment";

function previewPaymentConfirmation(input: {
  loanId: string;
  amountMinor: number;
  paidAt: string;
  strategy?: OverpaymentStrategy;
}): Promise<PaymentPreview>;
```

Endpoints:

```text
POST /api/loans/:id/payment-requests
POST /api/payment-requests/:id/preview
POST /api/payment-requests/:id/confirm
POST /api/payment-requests/:id/reject
POST /api/payment-requests/:id/dispute
```

- [ ] **Step 1: Написать calculation tests**

Покрыть:

```ts
it("keeps regular payment and reduces term");
it("keeps term and reduces regular payment");
it("preserves all paid rows");
it("creates a new schedule version");
it("never produces negative principal");
it("closes loan when remaining principal reaches zero");
it("rejects any strategy except reduce_term and reduce_payment");
```

- [ ] **Step 2: Добавить audit fields**

Расширить requests: `reportedAt`, `paymentMethod`, `comment`, `evidenceUrl`, `confirmedAmount`, `confirmedAt`, `rejectionReason`, `disputeReason`, `strategy`.

- [ ] **Step 3: Реализовать preview**

Preview не изменяет DB и возвращает old/new term, old/new payment, interest savings and schedule.

- [ ] **Step 4: Реализовать confirm transaction**

Transaction:

```text
lock request and loan
→ verify pending
→ build preview again
→ mark payment confirmed
→ create schedule version
→ update remaining amount
→ append audit event
→ send notifications
```

- [ ] **Step 5: Удалить третий UI-путь**

Интерфейс показывает только:

```text
Сократить срок
Уменьшить платёж
```

- [ ] **Step 6: Проверить**

```bash
npm run test -- server/domain/payment-recalculation.test.ts server/services/payment-service.test.ts server/routes/payments.test.ts
npm run check
```

- [ ] **Step 7: Commit**

```bash
git add shared/schema.ts migrations server client/src/pages/master/loan-details.tsx client/src/pages/borrower/payments.tsx
git commit -m "feat: add audited payment confirmation strategies"
```

### Task 15: Добавить неизменяемый аудит, просрочки и закрытие

**Files:**
- Modify: `shared/schema.ts`
- Create: `server/domain/audit.ts`
- Create: `server/domain/audit.test.ts`
- Create: `server/services/overdue-service.ts`
- Create: `server/services/closure-service.ts`
- Create: `server/services/closure-service.test.ts`
- Create: `server/routes/audit.ts`
- Modify: `server/routes/loans.ts`
- Modify: `client/src/pages/master/loan-details.tsx`
- Modify: `client/src/pages/borrower/overview.tsx`

**Interfaces:**
- Produces:

```text
GET  /api/loans/:id/timeline
POST /api/loans/:id/close
POST /api/loans/:id/report-discrepancy
```

- [ ] **Step 1: Написать tests**

Проверить append-only audit, overdue projection, zero balance closure and discrepancy window.

- [ ] **Step 2: Добавить tables**

`loan_events`, `loan_discrepancies`; запретить UPDATE/DELETE событий на уровне service interface.

- [ ] **Step 3: Реализовать overdue job**

Job меняет projection/status, но не начисляет штраф автоматически.

- [ ] **Step 4: Реализовать closure**

Закрытие допустимо при нулевом остатке и отсутствии pending/disputed payments.

- [ ] **Step 5: Проверить**

```bash
npm run test:server -- server/domain/audit.test.ts server/services/closure-service.test.ts
npm run check
```

- [ ] **Step 6: Commit**

```bash
git add shared/schema.ts migrations server client/src/pages
git commit -m "feat: add loan timeline overdue and closure"
```

---

## Release F — PWA, уведомления и тарифы

### Task 16: Добавить внутренние уведомления и безопасный push

**Files:**
- Modify: `shared/schema.ts`
- Create: `server/services/notification-service.ts`
- Create: `server/services/notification-service.test.ts`
- Create: `server/routes/notifications.ts`
- Modify: `server/pushNotifications.ts`
- Modify: `client/src/lib/pushNotifications.ts`
- Create: `client/src/pages/notifications.tsx`
- Create: `client/src/pages/notification-settings.tsx`
- Modify: `client/src/App.tsx`

**Interfaces:**
- Produces:

```text
GET   /api/notifications
PATCH /api/notifications/:id/read
POST  /api/notifications/read-all
GET   /api/notification-settings
PUT   /api/notification-settings
```

- [ ] **Step 1: Написать tests**

Проверить внутреннее уведомление даже при push failure и отсутствие чувствительных данных в push payload.

- [ ] **Step 2: Добавить tables**

`notifications`, `notification_preferences`.

- [ ] **Step 3: Реализовать event-to-notification mapping**

Каждое доменное событие создаёт внутреннее уведомление; push отправляется только если разрешён настройками.

- [ ] **Step 4: Проверить**

```bash
npm run test:server -- server/services/notification-service.test.ts
npm run test:client -- client/src/pages/notifications.tsx
```

- [ ] **Step 5: Commit**

```bash
git add shared/schema.ts migrations server client/src
git commit -m "feat: add notification center and safe push"
```

### Task 17: Реализовать offline shell и безопасное обновление PWA

**Files:**
- Modify: `client/public/sw.js`
- Modify: `client/src/main.tsx`
- Create: `client/src/lib/service-worker-updates.ts`
- Create: `client/src/lib/service-worker-updates.test.ts`
- Create: `client/src/pages/offline.tsx`
- Create: `client/src/components/product/update-banner.tsx`
- Modify: `client/public/manifest.json`
- Create: `client/public/icon-maskable-192.png`
- Create: `client/public/icon-maskable-512.png`
- Modify: `client/index.html`

**Interfaces:**
- Produces cache versioning, offline fallback and user-controlled activation.

- [ ] **Step 1: Написать tests**

Проверить update event handling, deferred reload and draft preservation.

- [ ] **Step 2: Реализовать cache policy**

Кешировать только app shell/static assets. API requests использовать network-only; offline response сообщает, что финансовые данные недоступны.

- [ ] **Step 3: Реализовать update banner**

`SKIP_WAITING` отправляется только после клика пользователя и сохранения текущего черновика.

- [ ] **Step 4: Исправить manifest icons**

Обычные icons имеют `purpose: "any"`, отдельные maskable — `purpose: "maskable"`.

- [ ] **Step 5: Проверить**

```bash
npm run test:client -- client/src/lib/service-worker-updates.test.ts
npm run build
npx playwright test e2e/pwa.spec.ts
```

- [ ] **Step 6: Commit**

```bash
git add client/public client/src client/index.html
git commit -m "feat: add resilient Meloan PWA lifecycle"
```

### Task 18: Перенести тарифы в профиль без оплаты

**Files:**
- Create: `client/src/pages/master/plans.tsx`
- Create: `client/src/pages/master/plans.test.tsx`
- Create: `server/routes/plans.ts`
- Create: `server/routes/plans.test.ts`
- Modify: `client/src/pages/master/settings.tsx`
- Modify: `client/src/pages/master/dashboard.tsx`
- Modify: `shared/schema.ts`

**Interfaces:**
- Produces:

```text
GET  /api/plans
GET  /api/account/plan-usage
POST /api/plans/interest
```

- [ ] **Step 1: Написать tests**

Проверить:

- тариф отсутствует над займами;
- отображается «Платные тарифы скоро»;
- interest не меняет plan;
- существующий пользователь не теряет функции.

- [ ] **Step 2: Добавить plan interest table**

`plan_interests(userId, planCode, createdAt)`.

- [ ] **Step 3: Реализовать планы**

Free/Expert/PRO берутся из серверной конфигурации, чтобы UI не обещал несуществующие функции.

- [ ] **Step 4: Проверить**

```bash
npm run test -- server/routes/plans.test.ts client/src/pages/master/plans.test.tsx
```

- [ ] **Step 5: Commit**

```bash
git add shared/schema.ts migrations server/routes/plans* client/src/pages/master
git commit -m "feat: add payment-free plan discovery"
```

---

## Final Hardening

### Task 19: Security, accessibility and full E2E gate

**Files:**
- Create: `e2e/lender-lifecycle.spec.ts`
- Create: `e2e/borrower-lifecycle.spec.ts`
- Create: `e2e/payment-strategies.spec.ts`
- Create: `e2e/offline-update.spec.ts`
- Create: `docs/operations/security-review.md`
- Create: `docs/operations/accessibility-review.md`
- Modify: `server/index.ts`
- Modify: `server/routes.ts`
- Modify: `server/middleware/authorization.ts`

**Interfaces:**
- Produces final release gate.

- [ ] **Step 1: Убрать sensitive response logging**

В `server/index.ts` не сериализовать API response bodies. Логировать request id, method, route, status и duration.

- [ ] **Step 2: Добавить security middleware**

Проверить secure/session cookies, CSRF protection for cookie-authenticated mutations, rate limits and ownership guards.

- [ ] **Step 3: Написать end-to-end lifecycle**

Сценарий:

```text
lender login
→ profile
→ quote
→ create
→ invitation
→ borrower acceptance
→ disbursement
→ normal payment
→ reduce_term payment
→ reduce_payment payment
→ closure
```

- [ ] **Step 4: Запустить полный gate**

```bash
npm run check
npm run test
npm run build
npm run test:e2e
```

Expected: exit code 0.

- [ ] **Step 5: Провести mobile/a11y checks**

Проверить iPhone Safari и Android Chrome:

- zoom;
- safe area;
- keyboard;
- back gesture;
- standalone mode;
- offline;
- update;
- screen reader names;
- 44×44 targets;
- contrast.

- [ ] **Step 6: Commit**

```bash
git add server e2e docs/operations
git commit -m "test: harden Meloan release workflows"
```

### Task 20: Production rollout по релизам A–F

**Files:**
- Modify: `docs/operations/meloan-release-checklist.md`
- Create: `docs/operations/releases/release-a.md`
- Create: `docs/operations/releases/release-b.md`
- Create: `docs/operations/releases/release-c.md`
- Create: `docs/operations/releases/release-d.md`
- Create: `docs/operations/releases/release-e.md`
- Create: `docs/operations/releases/release-f.md`

**Interfaces:**
- Produces repeatable deploy/rollback record for every release.

- [ ] **Step 1: Создать release template**

Каждый файл содержит:

```text
commit SHA
database migration
backup path
build command
deploy command
service restart
health checks
critical API checks
UI smoke checks
rollback trigger
rollback commands
result
```

- [ ] **Step 2: Выпускать только один release за раз**

Перед каждым release:

```bash
git status --short
npm run check
npm run test
npm run build
pg_dump ...
```

- [ ] **Step 3: Проверить production**

```bash
curl -fsSIL https://meloan.ru/
curl -fsS https://meloan.ru/manifest.json
systemctl status meloan --no-pager
journalctl -u meloan --since "10 minutes ago" --no-pager
```

Дополнительно выполнить lender/borrower smoke scenario без изменения существующих production-займов.

- [ ] **Step 4: Зафиксировать результат**

Заполнить release file фактическими SHA, backup path и результатами проверок.

- [ ] **Step 5: Commit**

```bash
git add docs/operations
git commit -m "docs: record Meloan production rollout"
```

---

## Completion Criteria

План выполнен, когда:

- локальный checkout, GitHub и VPS соответствуют задокументированному release SHA;
- все миграции применены с backup и проверенным rollback;
- `npm run check`, `npm run test`, `npm run build`, `npm run test:e2e` проходят;
- кредитор проходит весь цикл от профиля до закрытия займа;
- заёмщик открывает magic link, понимает и подтверждает условия;
- подтверждение выдачи отделено от согласия с условиями;
- обычный и увеличенный платежи создают корректные версии графика;
- доступны только `reduce_term` и `reduce_payment`;
- технические статусы не видны пользователю;
- тарифы не блокируют первый сценарий и не имитируют оплату;
- документы и согласия версионируются;
- PWA корректно работает при установке, потере сети и обновлении;
- production smoke tests пройдены без повреждения существующих данных.
