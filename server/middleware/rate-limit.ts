export interface FixedWindowRateLimiter {
  consume(key: string): boolean | Promise<boolean>;
}

export function createFixedWindowRateLimiter(options: {
  limit: number;
  windowMs: number;
  now?: () => number;
}): FixedWindowRateLimiter {
  const now = options.now ?? Date.now;
  const buckets = new Map<string, { count: number; resetsAt: number }>();

  return {
    consume(key) {
      const timestamp = now();
      const current = buckets.get(key);
      if (!current || current.resetsAt <= timestamp) {
        buckets.set(key, {
          count: 1,
          resetsAt: timestamp + options.windowMs,
        });
        return true;
      }
      if (current.count >= options.limit) return false;
      current.count += 1;
      return true;
    },
  };
}
