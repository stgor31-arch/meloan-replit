import { eq, or, sql } from "drizzle-orm";
import {
  accountDeletionRequests,
  consentRecords,
  lenderProfiles,
} from "@shared/schema";
import { sessions, users } from "@shared/models/auth";
import { db } from "../db";
import type { AccountRepository } from "../routes/account";

export const accountRepository: AccountRepository = {
  async exportData(userId) {
    const [user] = await db.select().from(users).where(eq(users.id, userId));
    const [profile] = await db
      .select()
      .from(lenderProfiles)
      .where(eq(lenderProfiles.userId, userId));
    const consents = await db
      .select()
      .from(consentRecords)
      .where(eq(consentRecords.subjectId, userId));

    return {
      exportedAt: new Date().toISOString(),
      user: user ?? null,
      profile: profile ?? null,
      consents,
    };
  },

  async createDeletionRequest(userId, reason) {
    const [request] = await db
      .insert(accountDeletionRequests)
      .values({ userId, reason: reason || null })
      .returning({
        id: accountDeletionRequests.id,
        status: accountDeletionRequests.status,
      });
    return request;
  },

  async deleteSessions(userId) {
    const deleted = await db
      .delete(sessions)
      .where(
        or(
          sql`${sessions.sess} #>> '{passport,user,userId}' = ${userId}`,
          sql`${sessions.sess} #>> '{passport,user,claims,sub}' = ${userId}`,
        ),
      )
      .returning({ sid: sessions.sid });
    return deleted.length;
  },
};
