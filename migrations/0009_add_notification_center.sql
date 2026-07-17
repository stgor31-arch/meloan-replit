CREATE TYPE "notification_recipient_type" AS ENUM ('lender', 'borrower');
CREATE TYPE "notification_category" AS ENUM ('payment', 'loan', 'reminder');

CREATE TABLE "notifications" (
  "id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "recipient_type" "notification_recipient_type" NOT NULL,
  "recipient_id" varchar NOT NULL,
  "loan_id" varchar,
  "category" "notification_category" NOT NULL,
  "event_type" varchar NOT NULL,
  "title" text NOT NULL,
  "body" text NOT NULL,
  "action_url" text,
  "dedupe_key" varchar UNIQUE,
  "push_dispatched_at" timestamp,
  "read_at" timestamp,
  "created_at" timestamp DEFAULT now() NOT NULL,
  CONSTRAINT "notifications_loan_id_loans_id_fk" FOREIGN KEY ("loan_id") REFERENCES "loans"("id") ON DELETE cascade
);
CREATE INDEX "notifications_recipient_created_idx" ON "notifications" ("recipient_type", "recipient_id", "created_at");

CREATE TABLE "notification_preferences" (
  "id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "recipient_type" "notification_recipient_type" NOT NULL,
  "recipient_id" varchar NOT NULL,
  "push_enabled" integer DEFAULT 0 NOT NULL,
  "payment_events" integer DEFAULT 1 NOT NULL,
  "loan_events" integer DEFAULT 1 NOT NULL,
  "reminders" integer DEFAULT 1 NOT NULL,
  "updated_at" timestamp DEFAULT now() NOT NULL
);
CREATE UNIQUE INDEX "notification_preferences_recipient_idx" ON "notification_preferences" ("recipient_type", "recipient_id");

CREATE OR REPLACE FUNCTION create_notifications_for_loan_event() RETURNS trigger AS $$
DECLARE
  lender_user_id varchar;
  borrower_phone varchar;
  event_title text;
BEGIN
  SELECT lp."user_id", right(regexp_replace(l."borrower_contact", '\D', '', 'g'), 10)
  INTO lender_user_id, borrower_phone
  FROM "loans" l LEFT JOIN "lender_profiles" lp ON lp."id" = l."lender_profile_id"
  WHERE l."id" = NEW."loan_id";

  event_title := CASE NEW."type"
    WHEN 'loan_created' THEN 'Займ создан'
    WHEN 'invitation_created' THEN 'Приглашение создано'
    WHEN 'invitation_viewed' THEN 'Приглашение открыто'
    WHEN 'loan_status_changed' THEN 'Статус займа изменён'
    WHEN 'disbursement_recorded' THEN 'Выдача денег зафиксирована'
    WHEN 'disbursement_confirmed' THEN 'Получение денег подтверждено'
    WHEN 'payment_reported' THEN 'Получен новый платёж'
    WHEN 'payment_confirmed' THEN 'Платёж подтверждён'
    WHEN 'payment_rejected' THEN 'Платёж отклонён'
    WHEN 'payment_disputed' THEN 'Платёж оспорен'
    WHEN 'loan_overdue' THEN 'Появилась просрочка'
    WHEN 'loan_overdue_cured' THEN 'Просрочка устранена'
    WHEN 'discrepancy_reported' THEN 'Сообщено о расхождении'
    WHEN 'loan_closed' THEN 'Займ закрыт'
    ELSE 'Займ обновлён'
  END;

  IF lender_user_id IS NOT NULL THEN
    INSERT INTO "notifications" ("recipient_type", "recipient_id", "loan_id", "category", "event_type", "title", "body", "action_url", "dedupe_key")
    VALUES ('lender', lender_user_id, NEW."loan_id", CASE WHEN NEW."type" LIKE 'payment_%' THEN 'payment'::notification_category ELSE 'loan'::notification_category END, NEW."type", event_title, 'Откройте займ, чтобы посмотреть подробности.', '/master/loan/' || NEW."loan_id", NEW."id" || ':lender');
  END IF;
  IF borrower_phone IS NOT NULL AND borrower_phone <> '' THEN
    INSERT INTO "notifications" ("recipient_type", "recipient_id", "loan_id", "category", "event_type", "title", "body", "action_url", "dedupe_key")
    VALUES ('borrower', borrower_phone, NEW."loan_id", CASE WHEN NEW."type" LIKE 'payment_%' THEN 'payment'::notification_category ELSE 'loan'::notification_category END, NEW."type", event_title, 'Откройте приложение, чтобы посмотреть подробности.', '/borrower/overview', NEW."id" || ':borrower');
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER loan_events_create_notifications
  AFTER INSERT ON "loan_events"
  FOR EACH ROW EXECUTE FUNCTION create_notifications_for_loan_event();
