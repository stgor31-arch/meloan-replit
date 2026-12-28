# Meloan visual direction — 29 December 2026

Owner approved native Apple-inspired UI, Liquid Glass with fluid movement, and selected concept A (engraved signature canvas). Refined A preview presented for review.

## Signature canvas
- Use a single smoothly drawn shield contour based on Meloan's real existing logo and two restrained clasp-inspired arcs; one faint diagonal wordmark per corner, tilted 19° rising to the right relative to the main text. Include recognizable, simplified handshake finger and clasp outlines inside the shield, without a second shield outline or noisy raster details. Do not repeat, double-stroke, trace noisy raster edges, or use bright logo gradients on the app background.
- Upper-right and lower-left corners fade to absolute zero by the middle of the screen; content cards and numbers remain opaque and contrast-safe. Light pearl-blue canvas, muted blue-gray hairlines; dark mode uses independently tuned neutral contrast. Decorative elements hidden from accessibility tree and never intercept touches.
- Visual reference: approved A from the comparison, refined preview created in the working project (meloan_signature_canvas_v3.png). Not an app screenshot. Implement as scalable vectors/SwiftUI Canvas rather than stretching a bitmap. Responsive to aspect ratio, system contrast and Reduce Transparency; no brand texture behind data.

## Liquid Glass and motion
- System TabView, navigation, sheets, share sheet and native controls use iOS 26 appearance when built with latest Apple SDK. Use glass only for navigation and primary interactive controls, not on loan content. Support iOS 17+ with system materials fallback; custom iOS 26 API guarded by SDK and runtime availability.
- Smooth native push from overview to loan; spring/short ease transitions for role switch, sheet and confirmed state; balance and progress animate only after authoritative confirmed result. Haptic success once on real completed action, not optimistic. Respect Reduce Motion (no bouncy/overshoot animation, use simple fade or none).
- Keep annual rate and principal/interest split immediately readable. Face ID confirmation concept remains pending backend integration; no real transfer.

## Acceptance
- Compare both representative screens and clean canvas on iPhone simulator at light/dark, compact/large Dynamic Type, Reduce Motion/Transparency. Confirm center is clean, no visible overlap on major data, animations do not delay interaction, and no fabricated system authentication or transaction confirmation.
- Baseline build on d5cc2dc426f585809a3acec95a9fa0dde55011d8 still pending macOS availability; implement visual refinements only in isolated branch and verify after baseline. Existing website unchanged.
