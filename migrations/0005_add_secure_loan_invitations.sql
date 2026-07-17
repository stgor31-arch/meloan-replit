CREATE TABLE IF NOT EXISTS "loan_events" (
  "id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "loan_id" varchar NOT NULL,
  "type" varchar NOT NULL,
  "data" jsonb NOT NULL,
  "created_at" timestamp DEFAULT now() NOT NULL,
  CONSTRAINT "loan_events_loan_id_loans_id_fk" FOREIGN KEY ("loan_id") REFERENCES "public"."loans"("id") ON DELETE cascade
);
CREATE INDEX IF NOT EXISTS "loan_events_loan_id_idx" ON "loan_events" USING btree ("loan_id");

CREATE TABLE IF NOT EXISTS "loan_invitations" (
  "id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "loan_id" varchar NOT NULL,
  "token_hash" varchar NOT NULL,
  "short_code_hash" varchar NOT NULL,
  "expires_at" timestamp NOT NULL,
  "revoked_at" timestamp,
  "viewed_at" timestamp,
  "created_at" timestamp DEFAULT now() NOT NULL,
  CONSTRAINT "loan_invitations_loan_id_loans_id_fk"
    FOREIGN KEY ("loan_id") REFERENCES "public"."loans"("id")
    ON DELETE cascade ON UPDATE no action
);

CREATE UNIQUE INDEX IF NOT EXISTS "loan_invitations_token_hash_unique"
  ON "loan_invitations" USING btree ("token_hash");
CREATE INDEX IF NOT EXISTS "loan_invitations_short_code_hash_idx"
  ON "loan_invitations" USING btree ("short_code_hash");
CREATE INDEX IF NOT EXISTS "loan_invitations_loan_id_idx"
  ON "loan_invitations" USING btree ("loan_id");

CREATE TABLE IF NOT EXISTS "rate_limit_buckets" (
  "key" varchar PRIMARY KEY NOT NULL,
  "window_start" timestamp NOT NULL,
  "count" integer DEFAULT 0 NOT NULL
);
