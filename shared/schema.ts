import { sql } from "drizzle-orm";
import { pgTable, text, varchar, integer, bigint, numeric, timestamp, pgEnum, jsonb, uniqueIndex, index } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";
import { LOAN_STATUSES } from "./loan-status";

export type InvitationPurpose = "agreement" | "loan_access";

export const loanStatusEnum = pgEnum("loan_status", LOAN_STATUSES);
export const paymentFrequencyEnum = pgEnum("payment_frequency", ["once", "monthly", "weekly", "daily"]);
export const scheduleStatusEnum = pgEnum("schedule_status", ["upcoming", "paid", "overdue"]);
export const paymentRequestStatusEnum = pgEnum("payment_request_status", ["pending", "confirmed", "rejected", "disputed"]);
export const documentVersionStatusEnum = pgEnum("document_version_status", ["draft", "published", "retired"]);
export const consentSubjectTypeEnum = pgEnum("consent_subject_type", ["user", "borrower"]);
export const disbursementStatusEnum = pgEnum("disbursement_status", ["pending", "confirmed", "cancelled"]);

export const lenderProfiles = pgTable("lender_profiles", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  name: text("name").notNull(),
  birthDate: text("birth_date"),
  passport: text("passport"),
  address: text("address"),
  paymentInfo: text("payment_info"),
  paymentMethod: varchar("payment_method"),
  sbpPhone: text("sbp_phone"),
  bankDetails: text("bank_details"),
  paymentComment: text("payment_comment"),
  phone: text("phone").notNull(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const loans = pgTable("loans", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  lenderProfileId: varchar("lender_profile_id").references(() => lenderProfiles.id),
  borrowerName: text("borrower_name").notNull(),
  borrowerContact: text("borrower_contact").notNull(),
  amount: integer("amount").notNull(),
  termMonths: integer("term_months").notNull(),
  ratePercent: numeric("rate_percent", { precision: 10, scale: 4 }).notNull(),
  startDate: text("start_date").notNull(),
  status: loanStatusEnum("status").notNull().default("pending"),
  frequency: paymentFrequencyEnum("frequency").notNull().default("monthly"),
  monthlyPayment: integer("monthly_payment").notNull(),
  totalRepayment: integer("total_repayment").notNull(),
  remainingAmount: integer("remaining_amount").notNull(),
  borrowerPassport: text("borrower_passport"),
  borrowerAddress: text("borrower_address"),
  signedAt: text("signed_at"),
  borrowerRating: integer("borrower_rating"),
  lenderRating: integer("lender_rating"),
  currentVersionId: varchar("current_version_id"),
});

export const scheduleItems = pgTable("schedule_items", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  loanId: varchar("loan_id").notNull().references(() => loans.id),
  itemIndex: integer("item_index").notNull(),
  date: text("date").notNull(),
  amount: integer("amount").notNull(),
  principalPart: integer("principal_part").notNull().default(0),
  interestPart: integer("interest_part").notNull().default(0),
  remainingAfter: integer("remaining_after").notNull().default(0),
  status: scheduleStatusEnum("status").notNull().default("upcoming"),
  paidDate: text("paid_date"),
  paidAmount: integer("paid_amount"),
});

export const paymentRequests = pgTable("payment_requests", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  loanId: varchar("loan_id").notNull().references(() => loans.id),
  amount: integer("amount").notNull(),
  status: paymentRequestStatusEnum("status").notNull().default("pending"),
  timestamp: text("timestamp").notNull(),
  reportedAt: timestamp("reported_at").notNull().defaultNow(),
  paymentMethod: varchar("payment_method").notNull().default("other"),
  comment: text("comment"),
  evidenceUrl: text("evidence_url"),
  confirmedAmount: integer("confirmed_amount"),
  confirmedAt: timestamp("confirmed_at"),
  rejectionReason: text("rejection_reason"),
  disputeReason: text("dispute_reason"),
  strategy: varchar("strategy"),
});

export const documentVersions = pgTable("document_versions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  type: varchar("type").notNull(),
  version: varchar("version").notNull(),
  title: text("title").notNull(),
  content: text("content").notNull(),
  contentHash: varchar("content_hash").notNull(),
  status: documentVersionStatusEnum("status").notNull().default("draft"),
  publishedAt: timestamp("published_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const consentRecords = pgTable("consent_records", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  subjectType: consentSubjectTypeEnum("subject_type").notNull(),
  subjectId: varchar("subject_id").notNull(),
  loanId: varchar("loan_id").references(() => loans.id),
  documentVersionId: varchar("document_version_id").notNull().references(() => documentVersions.id),
  contextJson: jsonb("context_json").notNull().default({}),
  acceptedAt: timestamp("accepted_at").notNull().defaultNow(),
});

export const accountDeletionRequests = pgTable("account_deletion_requests", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  reason: text("reason"),
  status: varchar("status").notNull().default("pending"),
  requestedAt: timestamp("requested_at").notNull().defaultNow(),
  resolvedAt: timestamp("resolved_at"),
});

export const loanDrafts = pgTable("loan_drafts", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  data: jsonb("data").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const idempotencyKeys = pgTable("idempotency_keys", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  scope: varchar("scope").notNull(),
  key: varchar("key").notNull(),
  requestHash: varchar("request_hash").notNull(),
  response: jsonb("response").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => ({
  scopeKeyUnique: uniqueIndex("idempotency_keys_scope_key_unique").on(table.scope, table.key),
}));

export const loanInvitations = pgTable("loan_invitations", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  loanId: varchar("loan_id").notNull().references(() => loans.id, { onDelete: "cascade" }),
  loanVersionId: varchar("loan_version_id").notNull(),
  tokenHash: varchar("token_hash").notNull(),
  shortCodeHash: varchar("short_code_hash").notNull(),
  purpose: varchar("purpose")
    .$type<InvitationPurpose>()
    .notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  revokedAt: timestamp("revoked_at"),
  viewedAt: timestamp("viewed_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => ({
  tokenHashUnique: uniqueIndex("loan_invitations_token_hash_unique").on(table.tokenHash),
  shortCodeHashIndex: index("loan_invitations_short_code_hash_idx").on(table.shortCodeHash),
  loanIdIndex: index("loan_invitations_loan_id_idx").on(table.loanId),
}));

export const borrowerDevices = pgTable("borrower_devices", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  loanId: varchar("loan_id").notNull().references(() => loans.id, { onDelete: "cascade" }),
  invitationId: varchar("invitation_id").notNull().references(() => loanInvitations.id, { onDelete: "cascade" }),
  tokenHash: varchar("token_hash").notNull(),
  pinSalt: varchar("pin_salt"),
  pinHash: varchar("pin_hash"),
  passkeyId: varchar("passkey_id"),
  passkeyPublicKey: text("passkey_public_key"),
  passkeyCounter: bigint("passkey_counter", { mode: "number" }).notNull().default(0),
  failedAttempts: integer("failed_attempts").notNull().default(0),
  expiresAt: timestamp("expires_at").notNull(),
  revokedAt: timestamp("revoked_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  lastUsedAt: timestamp("last_used_at").notNull().defaultNow(),
}, (table) => ({
  tokenHashUnique: uniqueIndex("borrower_devices_token_hash_unique").on(table.tokenHash),
  loanIndex: index("borrower_devices_loan_idx").on(table.loanId),
  passkeyUnique: uniqueIndex("borrower_devices_passkey_unique").on(table.passkeyId),
}));
export type BorrowerDevice = typeof borrowerDevices.$inferSelect;

export const rateLimitBuckets = pgTable("rate_limit_buckets", {
  key: varchar("key").primaryKey(),
  windowStart: timestamp("window_start").notNull(),
  count: integer("count").notNull().default(0),
});

export const loanVersions = pgTable("loan_versions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  loanId: varchar("loan_id").notNull().references(() => loans.id, { onDelete: "cascade" }),
  version: integer("version").notNull(),
  termsJson: jsonb("terms_json").notNull(),
  termsHash: varchar("terms_hash").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  supersededAt: timestamp("superseded_at"),
}, (table) => ({
  loanVersionUnique: uniqueIndex("loan_versions_loan_version_unique").on(table.loanId, table.version),
}));

export const scheduleVersions = pgTable("schedule_versions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  loanVersionId: varchar("loan_version_id").notNull().references(() => loanVersions.id, { onDelete: "cascade" }),
  scheduleJson: jsonb("schedule_json").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const loanDocumentSnapshots = pgTable("loan_document_snapshots", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  loanId: varchar("loan_id").notNull().references(() => loans.id, { onDelete: "cascade" }),
  loanVersionId: varchar("loan_version_id").notNull().references(() => loanVersions.id, { onDelete: "cascade" }),
  documentVersionId: varchar("document_version_id").notNull().references(() => documentVersions.id),
  type: varchar("type").notNull(),
  version: varchar("version").notNull(),
  contentHash: varchar("content_hash").notNull(),
  content: text("content").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const loanDisbursements = pgTable("loan_disbursements", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  loanId: varchar("loan_id").notNull().references(() => loans.id, { onDelete: "cascade" }),
  amount: integer("amount").notNull(),
  method: varchar("method").notNull(),
  reference: text("reference"),
  status: disbursementStatusEnum("status").notNull().default("pending"),
  disbursedAt: timestamp("disbursed_at").notNull(),
  confirmedAt: timestamp("confirmed_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const loanEvents = pgTable("loan_events", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  loanId: varchar("loan_id").notNull().references(() => loans.id, { onDelete: "cascade" }),
  type: varchar("type").notNull(),
  data: jsonb("data").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const loanDiscrepancies = pgTable("loan_discrepancies", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  loanId: varchar("loan_id").notNull().references(() => loans.id, { onDelete: "cascade" }),
  reporterType: varchar("reporter_type").notNull(),
  reason: text("reason").notNull(),
  status: varchar("status").notNull().default("open"),
  reportedAt: timestamp("reported_at").notNull(),
  resolvedAt: timestamp("resolved_at"),
});

export const insertLenderProfileSchema = createInsertSchema(lenderProfiles).omit({ id: true, userId: true });
export type InsertLenderProfile = z.infer<typeof insertLenderProfileSchema>;
export type LenderProfile = typeof lenderProfiles.$inferSelect;

export const insertLoanSchema = createInsertSchema(loans).omit({
  id: true, status: true, monthlyPayment: true, totalRepayment: true, remainingAmount: true,
  borrowerPassport: true, borrowerAddress: true, signedAt: true, borrowerRating: true, lenderRating: true,
});
export type InsertLoan = z.infer<typeof insertLoanSchema>;
export type Loan = typeof loans.$inferSelect;

export const insertScheduleItemSchema = createInsertSchema(scheduleItems).omit({ id: true });
export type InsertScheduleItem = z.infer<typeof insertScheduleItemSchema>;
export type ScheduleItem = typeof scheduleItems.$inferSelect;

export const insertPaymentRequestSchema = createInsertSchema(paymentRequests).omit({ id: true, status: true });
export type InsertPaymentRequest = z.infer<typeof insertPaymentRequestSchema>;
export type PaymentRequest = typeof paymentRequests.$inferSelect;
export type DocumentVersion = typeof documentVersions.$inferSelect;
export type ConsentRecord = typeof consentRecords.$inferSelect;
export type AccountDeletionRequest = typeof accountDeletionRequests.$inferSelect;
export type StoredLoanDraft = typeof loanDrafts.$inferSelect;
export type StoredIdempotencyKey = typeof idempotencyKeys.$inferSelect;
export type LoanInvitation = typeof loanInvitations.$inferSelect;
export type LoanVersion = typeof loanVersions.$inferSelect;
export type ScheduleVersion = typeof scheduleVersions.$inferSelect;
export type LoanDocumentSnapshot = typeof loanDocumentSnapshots.$inferSelect;
export type LoanDisbursement = typeof loanDisbursements.$inferSelect;
export type LoanEvent = typeof loanEvents.$inferSelect;
export type LoanDiscrepancy = typeof loanDiscrepancies.$inferSelect;

export const pushSubscriptionTypeEnum = pgEnum("push_sub_type", ["lender", "borrower"]);
export const notificationRecipientTypeEnum = pgEnum("notification_recipient_type", ["lender", "borrower"]);
export const notificationCategoryEnum = pgEnum("notification_category", ["payment", "loan", "reminder"]);

export const notifications = pgTable("notifications", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  recipientType: notificationRecipientTypeEnum("recipient_type").notNull(),
  recipientId: varchar("recipient_id").notNull(),
  loanId: varchar("loan_id").references(() => loans.id, { onDelete: "cascade" }),
  category: notificationCategoryEnum("category").notNull(),
  eventType: varchar("event_type").notNull(),
  title: text("title").notNull(),
  body: text("body").notNull(),
  actionUrl: text("action_url"),
  dedupeKey: varchar("dedupe_key").unique(),
  pushDispatchedAt: timestamp("push_dispatched_at"),
  readAt: timestamp("read_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => [
  index("notifications_recipient_created_idx").on(table.recipientType, table.recipientId, table.createdAt),
]);

export const notificationPreferences = pgTable("notification_preferences", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  recipientType: notificationRecipientTypeEnum("recipient_type").notNull(),
  recipientId: varchar("recipient_id").notNull(),
  pushEnabled: integer("push_enabled").notNull().default(0),
  paymentEvents: integer("payment_events").notNull().default(1),
  loanEvents: integer("loan_events").notNull().default(1),
  reminders: integer("reminders").notNull().default(1),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}, (table) => [
  uniqueIndex("notification_preferences_recipient_idx").on(table.recipientType, table.recipientId),
]);

export const planInterests = pgTable("plan_interests", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  planCode: varchar("plan_code").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => [
  uniqueIndex("plan_interests_user_plan_idx").on(table.userId, table.planCode),
]);

export const pushSubscriptions = pgTable("push_subscriptions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  endpoint: text("endpoint").notNull().unique(),
  p256dh: text("p256dh").notNull(),
  auth: text("auth").notNull(),
  type: pushSubscriptionTypeEnum("type").notNull(),
  userId: varchar("user_id"),
  phone: text("phone"),
});

export type PushSubscription = typeof pushSubscriptions.$inferSelect;
export type Notification = typeof notifications.$inferSelect;
export type NotificationPreference = typeof notificationPreferences.$inferSelect;
export type PlanInterest = typeof planInterests.$inferSelect;

export * from "./models/auth";
