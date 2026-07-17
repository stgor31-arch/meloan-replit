CREATE TYPE "public"."disbursement_status" AS ENUM('pending', 'confirmed', 'cancelled');

ALTER TABLE "loans" ADD COLUMN "current_version_id" varchar;

CREATE TABLE "loan_versions" (
  "id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "loan_id" varchar NOT NULL,
  "version" integer NOT NULL,
  "terms_json" jsonb NOT NULL,
  "terms_hash" varchar NOT NULL,
  "created_at" timestamp DEFAULT now() NOT NULL,
  "superseded_at" timestamp
);

CREATE TABLE "schedule_versions" (
  "id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "loan_version_id" varchar NOT NULL,
  "schedule_json" jsonb NOT NULL,
  "created_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE "loan_document_snapshots" (
  "id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "loan_id" varchar NOT NULL,
  "loan_version_id" varchar NOT NULL,
  "document_version_id" varchar NOT NULL,
  "type" varchar NOT NULL,
  "version" varchar NOT NULL,
  "content_hash" varchar NOT NULL,
  "content" text NOT NULL,
  "created_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE "loan_disbursements" (
  "id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "loan_id" varchar NOT NULL,
  "amount" integer NOT NULL,
  "method" varchar NOT NULL,
  "reference" text,
  "status" "disbursement_status" DEFAULT 'pending' NOT NULL,
  "disbursed_at" timestamp NOT NULL,
  "confirmed_at" timestamp,
  "created_at" timestamp DEFAULT now() NOT NULL
);

WITH source AS (
  SELECT
    gen_random_uuid()::varchar AS version_id,
    l.id AS loan_id,
    jsonb_build_object(
      'lenderProfileId', l.lender_profile_id,
      'borrowerName', l.borrower_name,
      'borrowerContact', l.borrower_contact,
      'amount', l.amount,
      'termMonths', l.term_months,
      'ratePercent', l.rate_percent,
      'startDate', l.start_date,
      'frequency', l.frequency,
      'regularPayment', l.monthly_payment,
      'totalRepayment', l.total_repayment
    ) AS terms_json
  FROM loans l
  WHERE l.current_version_id IS NULL
), inserted AS (
  INSERT INTO loan_versions (id, loan_id, version, terms_json, terms_hash)
  SELECT version_id, loan_id, 1, terms_json, md5(terms_json::text)
  FROM source
  RETURNING id, loan_id
)
UPDATE loans
SET current_version_id = inserted.id
FROM inserted
WHERE loans.id = inserted.loan_id;

INSERT INTO schedule_versions (loan_version_id, schedule_json)
SELECT
  lv.id,
  COALESCE(jsonb_agg(to_jsonb(si) ORDER BY si.item_index) FILTER (WHERE si.id IS NOT NULL), '[]'::jsonb)
FROM loan_versions lv
LEFT JOIN schedule_items si ON si.loan_id = lv.loan_id
LEFT JOIN schedule_versions existing ON existing.loan_version_id = lv.id
WHERE existing.id IS NULL
GROUP BY lv.id;

ALTER TABLE "loan_invitations" ADD COLUMN "loan_version_id" varchar;
UPDATE "loan_invitations" i
SET "loan_version_id" = l."current_version_id", "revoked_at" = COALESCE(i."revoked_at", now())
FROM "loans" l
WHERE i."loan_id" = l."id";
ALTER TABLE "loan_invitations" ALTER COLUMN "loan_version_id" SET NOT NULL;

ALTER TABLE "loan_versions" ADD CONSTRAINT "loan_versions_loan_id_loans_id_fk"
  FOREIGN KEY ("loan_id") REFERENCES "public"."loans"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "schedule_versions" ADD CONSTRAINT "schedule_versions_loan_version_id_loan_versions_id_fk"
  FOREIGN KEY ("loan_version_id") REFERENCES "public"."loan_versions"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "loan_document_snapshots" ADD CONSTRAINT "loan_document_snapshots_loan_id_loans_id_fk"
  FOREIGN KEY ("loan_id") REFERENCES "public"."loans"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "loan_document_snapshots" ADD CONSTRAINT "loan_document_snapshots_loan_version_id_loan_versions_id_fk"
  FOREIGN KEY ("loan_version_id") REFERENCES "public"."loan_versions"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "loan_document_snapshots" ADD CONSTRAINT "loan_document_snapshots_document_version_id_document_versions_id_fk"
  FOREIGN KEY ("document_version_id") REFERENCES "public"."document_versions"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "loan_disbursements" ADD CONSTRAINT "loan_disbursements_loan_id_loans_id_fk"
  FOREIGN KEY ("loan_id") REFERENCES "public"."loans"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "loans" ADD CONSTRAINT "loans_current_version_id_loan_versions_id_fk"
  FOREIGN KEY ("current_version_id") REFERENCES "public"."loan_versions"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "loan_invitations" ADD CONSTRAINT "loan_invitations_loan_version_id_loan_versions_id_fk"
  FOREIGN KEY ("loan_version_id") REFERENCES "public"."loan_versions"("id") ON DELETE cascade ON UPDATE no action;

CREATE UNIQUE INDEX "loan_versions_loan_version_unique" ON "loan_versions" USING btree ("loan_id", "version");
CREATE INDEX "loan_disbursements_loan_id_idx" ON "loan_disbursements" USING btree ("loan_id");
