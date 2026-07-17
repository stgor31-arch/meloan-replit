ALTER TYPE "public"."payment_request_status" ADD VALUE IF NOT EXISTS 'disputed';

ALTER TABLE "payment_requests" ADD COLUMN "reported_at" timestamp DEFAULT now() NOT NULL;
ALTER TABLE "payment_requests" ADD COLUMN "payment_method" varchar DEFAULT 'other' NOT NULL;
ALTER TABLE "payment_requests" ADD COLUMN "comment" text;
ALTER TABLE "payment_requests" ADD COLUMN "evidence_url" text;
ALTER TABLE "payment_requests" ADD COLUMN "confirmed_amount" integer;
ALTER TABLE "payment_requests" ADD COLUMN "confirmed_at" timestamp;
ALTER TABLE "payment_requests" ADD COLUMN "rejection_reason" text;
ALTER TABLE "payment_requests" ADD COLUMN "dispute_reason" text;
ALTER TABLE "payment_requests" ADD COLUMN "strategy" varchar;

UPDATE "payment_requests"
SET "reported_at" = COALESCE(NULLIF("timestamp", '')::timestamp, now());

ALTER TABLE "payment_requests" ADD CONSTRAINT "payment_requests_strategy_check"
  CHECK ("strategy" IS NULL OR "strategy" IN ('reduce_term', 'reduce_payment'));

CREATE TABLE IF NOT EXISTS "loan_events" (
  "id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "loan_id" varchar NOT NULL,
  "type" varchar NOT NULL,
  "data" jsonb NOT NULL,
  "created_at" timestamp DEFAULT now() NOT NULL,
  CONSTRAINT "loan_events_loan_id_loans_id_fk" FOREIGN KEY ("loan_id") REFERENCES "public"."loans"("id") ON DELETE cascade
);
CREATE INDEX IF NOT EXISTS "loan_events_loan_id_idx" ON "loan_events" USING btree ("loan_id");
