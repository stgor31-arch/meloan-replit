import { eq, sql } from "drizzle-orm";
import { rateLimitBuckets } from "@shared/schema";
import { db } from "../db";
import type { FixedWindowRateLimiter } from "./rate-limit";

export function createDatabaseRateLimiter(options: {
  limit: number;
  windowMs: number;
}): FixedWindowRateLimiter {
  return {
    async consume(key) {
      return db.transaction(async (tx) => {
        await tx.execute(
          sql`select pg_advisory_xact_lock(hashtext(${"rate-limit:" + key}))`,
        );
        const now = new Date();
        const [bucket] = await tx
          .select()
          .from(rateLimitBuckets)
          .where(eq(rateLimitBuckets.key, key));
        if (
          !bucket ||
          now.getTime() - bucket.windowStart.getTime() >= options.windowMs
        ) {
          await tx
            .insert(rateLimitBuckets)
            .values({ key, windowStart: now, count: 1 })
            .onConflictDoUpdate({
              target: rateLimitBuckets.key,
              set: { windowStart: now, count: 1 },
            });
          return true;
        }
        if (bucket.count >= options.limit) return false;
        await tx
          .update(rateLimitBuckets)
          .set({ count: bucket.count + 1 })
          .where(eq(rateLimitBuckets.key, key));
        return true;
      });
    },
  };
}
