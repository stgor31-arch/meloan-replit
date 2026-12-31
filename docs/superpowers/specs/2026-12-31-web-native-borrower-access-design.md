# Meloan web/PWA: native visual language and borrower access

## Goal
Keep existing private-loan workflows and public SEO while translating the approved iOS design into the web: ink/navy typography, pearl-blue paper, restrained angled Meloan shield artwork fading from the upper-right and lower-left, translucent navigation, clear financial figures, system fonts and restrained motion. No production data or deployment until validated.

## Borrower access
- A first invitation remains the authoritative source; persistent access is enrolled only after successful one-time verification of the creditor's invitation code and the existing loan access/acceptance grant. A PIN is never stored plaintext in client storage; a server-side salted, peppered memory-hard verifier plus random device identifier in HttpOnly Secure SameSite cookie are required. No authentication by localStorage flags.
- Prefer WebAuthn passkeys with user verification (may use Face ID, Touch ID or device PIN), server-verified origin/challenge/signature, and supported-device detection. Preserve existing invitation recovery for new devices and lost credentials. No biometric data collected. Do not promise Face ID on unsupported combinations.
- Scope each credential to the verified loan and identity, never all loans for a phone number. Explicit lock/revoke and expiry, durable rate limit across IPs, regenerate auth session, no offline access to financial data. Existing agreement acceptance semantics retained; security review before rollout. Review invitation data minimization before enabling persistent enrollment in production.

## Approach
Use the existing React/Express/Postgres project, the approved native iOS artwork and assets; isolate in a branch based on production-release. Stage visual change first, then implement and test the server-persisted access flows and passkeys; preserve public content and route semantics. No changes to Git deployment, real DB, or auth credentials while staging.
