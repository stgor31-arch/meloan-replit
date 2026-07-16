ALTER TABLE "lender_profiles"
  ALTER COLUMN "passport" DROP NOT NULL,
  ALTER COLUMN "address" DROP NOT NULL,
  ALTER COLUMN "payment_info" DROP NOT NULL;

ALTER TABLE "lender_profiles"
  ADD COLUMN IF NOT EXISTS "birth_date" text,
  ADD COLUMN IF NOT EXISTS "payment_method" varchar,
  ADD COLUMN IF NOT EXISTS "sbp_phone" text,
  ADD COLUMN IF NOT EXISTS "bank_details" text,
  ADD COLUMN IF NOT EXISTS "payment_comment" text,
  ADD COLUMN IF NOT EXISTS "updated_at" timestamp NOT NULL DEFAULT now();
