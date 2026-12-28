import { describe, expect, it } from 'vitest';

import { createRateLimiter } from './rate-limit';

describe('createRateLimiter', () => {
  it('allows requests up to the limit and blocks the rest of the window', () => {
    const now = 1_000;
    const limiter = createRateLimiter({ limit: 2, windowMs: 60_000, now: () => now });

    const first = limiter.check('user-a');
    expect(first).toMatchObject({
      allowed: true,
      limit: 2,
      remaining: 1,
      resetAt: 61_000,
      retryAfterSeconds: 60,
    });

    const second = limiter.check('user-a');
    expect(second).toMatchObject({ allowed: true, remaining: 0 });

    const third = limiter.check('user-a');
    expect(third).toMatchObject({
      allowed: false,
      remaining: 0,
      retryAfterSeconds: 60,
    });
  });

  it('tracks users independently and resets after the window passes', () => {
    let now = 0;
    const limiter = createRateLimiter({ limit: 1, windowMs: 10_000, now: () => now });

    expect(limiter.check('user-a').allowed).toBe(true);
    expect(limiter.check('user-a').allowed).toBe(false);
    expect(limiter.check('user-b').allowed).toBe(true);

    now = 10_000;
    expect(limiter.check('user-a')).toMatchObject({
      allowed: true,
      remaining: 0,
      resetAt: 20_000,
    });
  });

  it('clears all windows on reset and validates options', () => {
    const now = 5_000;
    const limiter = createRateLimiter({ limit: 1, windowMs: 1_000, now: () => now });

    expect(limiter.check('user-a').allowed).toBe(true);
    expect(limiter.check('user-a').allowed).toBe(false);
    limiter.reset();
    expect(limiter.check('user-a').allowed).toBe(true);

    expect(() => createRateLimiter({ limit: 0 })).toThrow(RangeError);
    expect(() => createRateLimiter({ windowMs: 0 })).toThrow(RangeError);
  });
});
