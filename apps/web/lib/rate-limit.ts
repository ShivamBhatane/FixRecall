export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetAt: number;
  retryAfterSeconds: number;
}

export interface RateLimiterOptions {
  limit?: number;
  windowMs?: number;
  now?: () => number;
}

export interface RateLimiter {
  check(key: string): RateLimitResult;
  reset(): void;
}

interface WindowEntry {
  count: number;
  resetAt: number;
}

const DEFAULT_LIMIT = 60;
const DEFAULT_WINDOW_MS = 60_000;

/**
 * Simple in-memory fixed-window limiter keyed by user id. Good enough for the
 * first API pass; limits reset on restart and are per server instance.
 */
export function createRateLimiter(options: RateLimiterOptions = {}): RateLimiter {
  const limit = options.limit ?? DEFAULT_LIMIT;
  const windowMs = options.windowMs ?? DEFAULT_WINDOW_MS;
  const now = options.now ?? (() => Date.now());
  const entries = new Map<string, WindowEntry>();

  if (!Number.isInteger(limit) || limit <= 0) {
    throw new RangeError('limit must be a positive integer');
  }
  if (!Number.isFinite(windowMs) || windowMs <= 0) {
    throw new RangeError('windowMs must be a positive number');
  }

  return {
    check(key: string): RateLimitResult {
      const time = now();
      let entry = entries.get(key);

      if (!entry || time >= entry.resetAt) {
        entry = { count: 0, resetAt: time + windowMs };
        entries.set(key, entry);
      }

      entry.count += 1;
      const allowed = entry.count <= limit;
      const retryAfterSeconds = Math.max(1, Math.ceil((entry.resetAt - time) / 1000));

      return {
        allowed,
        limit,
        remaining: Math.max(0, limit - entry.count),
        resetAt: entry.resetAt,
        retryAfterSeconds,
      };
    },

    reset(): void {
      entries.clear();
    },
  };
}
