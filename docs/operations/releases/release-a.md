# Release A — foundation

- Logical range: `8703d58..03bb057`
- Scope: source baseline, test harness, shared financial calculations, loan state machine, product design system.
- Database changes: loan status expansion only; applied as part of the final one-shot candidate.
- Deployment mode: logical checkpoint; no intermediate production restart.
- Staging evidence: pending final candidate run on the restored production database.
- Rollback: restore the verified database dump and application archive recorded in the final rollout section.
- Result: deployed within candidate `f505edc`; production smoke passed.
