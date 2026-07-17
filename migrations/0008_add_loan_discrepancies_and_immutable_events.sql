CREATE TABLE "loan_discrepancies" (
  "id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "loan_id" varchar NOT NULL,
  "reporter_type" varchar NOT NULL,
  "reason" text NOT NULL,
  "status" varchar DEFAULT 'open' NOT NULL,
  "reported_at" timestamp NOT NULL,
  "resolved_at" timestamp,
  CONSTRAINT "loan_discrepancies_loan_id_loans_id_fk" FOREIGN KEY ("loan_id") REFERENCES "public"."loans"("id") ON DELETE cascade
);
CREATE INDEX "loan_discrepancies_loan_id_idx" ON "loan_discrepancies" USING btree ("loan_id");

INSERT INTO "loan_events" ("loan_id", "type", "data")
SELECT l."id", 'loan_closed', jsonb_build_object('actorId', 'migration', 'closedAt', now())
FROM "loans" l
WHERE l."status" = 'closed'
  AND NOT EXISTS (
    SELECT 1 FROM "loan_events" e
    WHERE e."loan_id" = l."id" AND e."type" = 'loan_closed'
  );

CREATE OR REPLACE FUNCTION prevent_loan_event_mutation() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'loan_events are append-only';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER loan_events_prevent_update
  BEFORE UPDATE OR DELETE ON "loan_events"
  FOR EACH ROW EXECUTE FUNCTION prevent_loan_event_mutation();
