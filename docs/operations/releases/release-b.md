# Release B — onboarding, legal documents, and profile

- Logical range: `94f21ab..0b155b4`
- Scope: public onboarding, navigation, versioned documents and consents, guided lender profile and data controls.
- Database changes: document versions, consent records, expanded lender profile, account deletion requests.
- Deployment mode: logical checkpoint; no intermediate production restart.
- Legal status: eight technical test versions retain an explicit warning that lawyer review and operator details are required.
- Staging evidence: pending final candidate run on the restored production database.
- Rollback: final rollout backup pair.
- Result: deployed within candidate `f505edc`; 8/8 legal test versions retain the lawyer warning.
