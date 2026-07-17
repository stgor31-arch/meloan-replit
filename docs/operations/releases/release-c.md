# Release C — transparent loan creation

- Logical range: `8e52609..d2835ec`
- Scope: quote flow, loan wizard, drafts, idempotent loan creation.
- Database changes: loan drafts and idempotency keys.
- Deployment mode: logical checkpoint; no intermediate production restart.
- Staging evidence: pending quote/create verification in the final lifecycle.
- Rollback: final rollout backup pair.
- Result: deployed within candidate `f505edc`; staging quote/create/idempotency lifecycle passed.
