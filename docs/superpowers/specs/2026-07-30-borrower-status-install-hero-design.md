# Borrower Payment Status and Welcome App Shell Design

**Date:** 2026-07-30
**Status:** approved in conversation; awaiting written-spec review
**Scope:** borrower schedule status presentation and the public Meloan welcome screen

## Goal

Make confirmed and overdue payments immediately distinguishable for the borrower, and make the welcome screen feel like the entry point to a mobile application rather than a text-heavy website.

## Approved direction

Use the existing Meloan visual language as a financial-app shell:

- a prominent rounded blue-gradient hero banner;
- an enlarged brand lockup;
- an installation story as the first carousel card;
- consistent schedule status semantics for lender and borrower.

The fixed lender/borrower role panel remains the primary action area. The hero does not add another competing CTA.

## 1. Borrower schedule statuses

The borrower schedule must use these three mutually exclusive visual states:

### Confirmed payment

- Applies when `item.status === "paid"`.
- The payment-number marker is a green circle containing a check icon.
- The supporting line reads `Оплата подтверждена: <date>`.
- The card may use a subtle green border or background tint, but text contrast must remain accessible.
- The displayed amount remains the scheduled amount. If `paidAmount` differs, show the factual amount as a secondary line, following the lender view.

### Overdue payment

- Applies when `item.status === "overdue"`.
- The payment-number marker uses an amber/yellow background and dark amber text.
- The card uses an amber border and a light amber background tint.
- The supporting line reads `Платёж просрочен`.
- The planned date remains visible so the borrower can identify when the payment was due.
- Yellow/amber styling must be accompanied by text; color alone must not carry status meaning.

### Upcoming payment

- Applies when `item.status === "upcoming"`.
- The payment-number marker remains neutral gray and contains the payment number.
- The supporting line shows the planned date.
- No warning or success tint is applied.

The lender’s current green confirmed-payment presentation remains unchanged. Shared presentation helpers may be introduced only if they reduce duplication without changing lender behavior.

## 2. Installation story

The first item in the welcome carousel is:

- title: `Установите Meloan`;
- summary: `Быстрый доступ и уведомления о платежах`;
- detailed text explains that Meloan can be added to the phone home screen and opened like an application.

The story has the highest priority and therefore appears before `Как работает Meloan`.

### Supported installation states

#### Install prompt available

When the browser supplies a deferred PWA installation prompt:

- show the action `Установить Meloan`;
- invoke the browser prompt only from an explicit user click;
- after successful acceptance, change the story state to `Meloan уже установлено`;
- if the user dismisses the browser prompt, keep the instructional state without showing an error.

#### iPhone or iPad

When running on iOS/iPadOS outside standalone mode:

- show the steps `Поделиться → На экран «Домой» → Добавить`;
- do not show a non-functional automatic-install button.

#### Already installed

When the app runs in standalone display mode or receives the installation completion event:

- show `Meloan уже установлено`;
- do not offer another installation action.

#### Other browsers

When no automatic prompt is available and the platform is not iOS:

- explain that installation is available from the browser menu;
- do not pretend that installation can be started automatically.

The installation state is client-side only. No server data or account state is required.

## 3. Welcome hero banner

Replace the current uncontained heading and paragraph with one rounded banner:

- blue-to-indigo gradient consistent with the primary Meloan color;
- approximately `24px` corner radius;
- white primary text and sufficiently contrasting secondary text;
- restrained decorative artwork related to agreements, schedules, or documents;
- compact enough that the carousel and fixed role actions remain discoverable on a 320px-wide phone.

Banner copy:

- heading: `Оформляйте договорённости и ведите частные займы`;
- description: `Meloan помогает оформить условия, вести график и сохранять историю. Сервис не выдаёт деньги и не является кредитором.`

The banner must not imply that Meloan issues loans, selects lenders, transfers money, or becomes a party to the agreement.

The banner contains no action button. The fixed `Я даю деньги` and `Я беру деньги` controls remain the only primary role-selection actions.

## 4. Enlarged brand lockup

On the welcome screen header:

- increase the shield logo from `36×36px` to `54×54px`;
- increase `Meloan` from `20px` to `30px`;
- increase the `simple agreements` subtitle proportionally while keeping it secondary;
- preserve the logout control and a comfortable minimum gap between the brand and that control;
- do not make the header sticky;
- keep the layout usable at 320px width without clipping or overlap.

## Accessibility and interaction

- Every story remains keyboard reachable.
- Installation actions have explicit accessible names.
- Status icons are decorative supplements to visible status text.
- The carousel retains horizontal snap scrolling, its current viewer behavior, Escape handling, focus restoration, and swipe navigation.
- Motion and gradients must not obscure text.
- Touch actions must retain at least a 44px target.

## Components and boundaries

Expected implementation areas:

- `client/src/pages/borrower/dashboard.tsx`: borrower schedule status presentation.
- `client/src/pages/welcome.tsx`: enlarged brand and hero banner.
- `client/src/components/onboarding/story-data.ts`: installation story content and priority.
- `client/src/components/onboarding/story-carousel.tsx`: installation-state action rendering if needed.
- `client/src/components/onboarding/story-viewer.tsx`: detailed installation instructions and action.
- A focused client hook or utility may own `beforeinstallprompt`, `appinstalled`, standalone detection, and iOS detection.

The PWA installation lifecycle must not be embedded directly into static story data.

## Error handling

- A dismissed or unavailable install prompt is not treated as a product error.
- Install-state detection must fail closed to instructions, never to a broken button.
- Missing schedule dates or paid dates must not crash rendering; fall back to the planned date where available.
- Unknown schedule statuses retain neutral presentation rather than being labeled confirmed or overdue.

## Testing

Automated tests must cover:

- borrower confirmed, overdue, and upcoming schedule states;
- visible textual status independent of color;
- installation story is first;
- install prompt available, dismissed, accepted, iOS instructions, generic instructions, and already-installed states;
- hero banner copy and absence of a competing hero CTA;
- enlarged logo and brand typography classes;
- existing story carousel navigation and accessibility behavior remain passing;
- 320px, 375px, and 430px welcome-screen layout contracts.

Release verification must include:

- full test suite;
- TypeScript check;
- production build;
- mobile visual inspection at 320px, 375px, and 430px;
- borrower schedule inspection using paid, overdue, and upcoming rows;
- production smoke checks for Meloan and the adjacent Full Fridge service.

## Acceptance criteria

1. A borrower can distinguish confirmed, overdue, and upcoming payments without relying only on color.
2. Confirmed borrower payments use the same green-check meaning as the lender view.
3. The installation story is first and never exposes a non-functional install button.
4. The welcome value proposition is contained in a clearly app-like banner.
5. The logo and product name are 1.5 times their current size without breaking 320px layout.
6. Role-selection actions remain fixed, visible, and visually dominant.
7. Existing legal positioning and carousel accessibility behavior are preserved.
