DO $$
BEGIN
  CREATE TYPE "document_version_status" AS ENUM ('draft', 'published', 'retired');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  CREATE TYPE "consent_subject_type" AS ENUM ('user', 'borrower');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS "document_versions" (
  "id" varchar PRIMARY KEY DEFAULT gen_random_uuid(),
  "type" varchar NOT NULL,
  "version" varchar NOT NULL,
  "title" text NOT NULL,
  "content" text NOT NULL,
  "content_hash" varchar NOT NULL,
  "status" "document_version_status" NOT NULL DEFAULT 'draft',
  "published_at" timestamp,
  "created_at" timestamp NOT NULL DEFAULT now(),
  CONSTRAINT "document_versions_type_version_unique" UNIQUE ("type", "version")
);

CREATE TABLE IF NOT EXISTS "consent_records" (
  "id" varchar PRIMARY KEY DEFAULT gen_random_uuid(),
  "subject_type" "consent_subject_type" NOT NULL,
  "subject_id" varchar NOT NULL,
  "loan_id" varchar REFERENCES "loans"("id"),
  "document_version_id" varchar NOT NULL REFERENCES "document_versions"("id"),
  "context_json" jsonb NOT NULL DEFAULT '{}'::jsonb,
  "accepted_at" timestamp NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS "consent_records_subject_idx"
  ON "consent_records" ("subject_type", "subject_id", "accepted_at");
