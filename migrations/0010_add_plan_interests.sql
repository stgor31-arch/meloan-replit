CREATE TABLE "plan_interests" (
  "id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" varchar NOT NULL,
  "plan_code" varchar NOT NULL,
  "created_at" timestamp DEFAULT now() NOT NULL
);
CREATE UNIQUE INDEX "plan_interests_user_plan_idx" ON "plan_interests" ("user_id", "plan_code");
