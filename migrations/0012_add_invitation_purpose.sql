ALTER TABLE "loan_invitations"
  ADD COLUMN IF NOT EXISTS "purpose" varchar;

ALTER TABLE "loan_invitations"
  ALTER COLUMN "purpose" SET DEFAULT 'agreement';

UPDATE "loan_invitations"
SET "purpose" = 'agreement'
WHERE "purpose" IS NULL
   OR "purpose" NOT IN ('agreement', 'loan_access');

ALTER TABLE "loan_invitations"
  ALTER COLUMN "purpose" SET NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'loan_invitations_purpose_check'
      AND conrelid = 'loan_invitations'::regclass
  ) THEN
    ALTER TABLE "loan_invitations"
      ADD CONSTRAINT "loan_invitations_purpose_check"
      CHECK (purpose IN ('agreement', 'loan_access'));
  END IF;
END
$$;

ALTER TABLE "loan_invitations"
  ALTER COLUMN "purpose" DROP DEFAULT;
