# Meloan native iOS implementation plan
> Use executing-plans; isolated development branch.
**Goal:** Build a native SwiftUI demo demonstrating the entire approved experience, without touching live data.
**Architecture:** Foundation core model and SwiftUI app with explicit demo mode. Reusable server-independent display models; production loan calculations remain server-owned.
**Tech stack:** Swift 5.9, SwiftUI, iOS 17+, UserNotifications/LocalAuthentication, XCTest.
**Spec:** docs/superpowers/specs/2026-12-28-native-ios-design.md
## Task 1 — Core model
- [ ] Write Swift tests for 0%, 18% payment breakdown, cents rounding and balance, local payment confirmation idempotency, negative input rejection.
- [ ] Run swift test, expect failure before implementation (requires Swift toolchain).
- [ ] Implement Core/LoanModels.swift, then run swift test.
## Task 2 — SwiftUI native demo
- [ ] Write UI tests (dashboard, rate, repayment split, toggling roles, payment confirmation, privacy screen).
- [ ] Implement app views, native navigation, demo state, secure local unlock preview and notification permission/test.
- [ ] Build/test on Xcode simulator. No real money operations or production accounts.
## Task 3 — Xcode verification and next integration
- [ ] Generate Xcode project, run Swift tests and unsigned simulator build in GitHub Mac CI if available. Keep branch separate.
- [ ] Document remaining integration: passkeys, session/account linking, APNs token registration, idempotent API, migration, production audit and real-device TestFlight.
## Review focus
Invalid money/rate, zero interest, incomplete payments, duplicate confirmation, Face ID unavailable, disabled notification permissions, lockscreen privacy, no misleading real-account or alert status.
