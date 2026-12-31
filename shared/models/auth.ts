import { sql } from "drizzle-orm";
import { bigint, integer, text, index, uniqueIndex, jsonb, pgTable, timestamp, varchar } from "drizzle-orm/pg-core";

// Session storage table.
// (IMPORTANT) This table is mandatory for Replit Auth, don't drop it.
export const sessions = pgTable(
  "sessions",
  {
    sid: varchar("sid").primaryKey(),
    sess: jsonb("sess").notNull(),
    expire: timestamp("expire").notNull(),
  },
  (table) => [index("IDX_session_expire").on(table.expire)]
);

// User storage table.
// (IMPORTANT) This table is mandatory for Replit Auth, don't drop it.
export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  email: varchar("email").unique(),
  firstName: varchar("first_name"),
  lastName: varchar("last_name"),
  profileImageUrl: varchar("profile_image_url"),
  telegramId: varchar("telegram_id").unique(),
  yandexId: varchar("yandex_id").unique(),
  vkId: varchar("vk_id").unique(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, t=>[uniqueIndex("users_email_lower_unique").on(sql`lower(${t.email})`).where(sql`${t.email} is not null`)]);

export type UpsertUser = typeof users.$inferInsert;
export type User = typeof users.$inferSelect;


export const accountEmailIdentities = pgTable("account_email_identities", {
  email: varchar("email").primaryKey(),
  userId: varchar("user_id").notNull().unique().references(()=>users.id,{onDelete:"cascade"}),
  verifiedAt: timestamp("verified_at").notNull().defaultNow(),
});
export const accountEmailChallenges = pgTable("account_email_challenges", {
  id: varchar("id").primaryKey(),
  email: varchar("email").notNull(),
  sessionHash: varchar("session_hash").notNull(),
  codeHash: varchar("code_hash").notNull(),
  failedAttempts: integer("failed_attempts").notNull().default(0),
  expiresAt: timestamp("expires_at").notNull(),
  consumedAt: timestamp("consumed_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, t=>[index("account_email_challenges_expires_idx").on(t.expiresAt)]);
export const accountPasskeys = pgTable("account_passkeys", {
  credentialId:varchar("credential_id").primaryKey(),
  userId:varchar("user_id").notNull().references(()=>users.id,{onDelete:"cascade"}),
  publicKey:text("public_key").notNull(),
  counter:bigint("counter",{mode:"number"}).notNull().default(0),
  createdAt:timestamp("created_at").notNull().defaultNow(),
  lastUsedAt:timestamp("last_used_at"),
  revokedAt:timestamp("revoked_at"),
},t=>[index("account_passkeys_user_idx").on(t.userId)]);
export const accountPasskeyChallenges = pgTable("account_passkey_challenges", {
  id:varchar("id").primaryKey(),
  kind:varchar("kind").$type<"register"|"authenticate">().notNull(),
  sessionHash:varchar("session_hash").notNull(),
  userId:varchar("user_id").references(()=>users.id,{onDelete:"cascade"}),
  expected:text("expected").notNull(),
  expiresAt:timestamp("expires_at").notNull(),
  consumedAt:timestamp("consumed_at"),
},t=>[index("account_passkey_challenges_expires_idx").on(t.expiresAt)]);
export type AccountEmailChallenge = typeof accountEmailChallenges.$inferSelect;
export type AccountPasskey = typeof accountPasskeys.$inferSelect;
export type AccountPasskeyChallenge = typeof accountPasskeyChallenges.$inferSelect;
