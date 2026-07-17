# Release D — invitation and acceptance lifecycle

- Logical range: `43ac528..c559ed5`
- Scope: secure invitations, borrower session grant, versioned acceptance, disbursement/receipt confirmation, lender and borrower dashboards.
- Database changes: invitations, rate limits, loan events, loan/schedule versions, document snapshots, disbursements.
- Deployment mode: logical checkpoint; no intermediate production restart.
- Staging evidence: pending invite/accept/disbursement/receipt verification in the final lifecycle.
- Rollback: final rollout backup pair.
- Result: deployed within candidate `f505edc`; invitation, 8-document acceptance, disbursement and receipt lifecycle passed.
