import { ApiError } from "./http.js";

const windows = new Map<string, { count: number; resetAt: number }>();

/**
 * Fixed-window limiter held in memory. Each serverless instance counts on its
 * own, so this slows abuse rather than enforcing an exact global quota.
 * OTP limits, which must be exact, are counted in Postgres instead.
 */
export function rateLimit(key: string, max: number, windowMs = 60_000, now = Date.now()) {
  const current = windows.get(key);
  if (!current || current.resetAt <= now) {
    if (windows.size > 5_000) windows.clear();
    windows.set(key, { count: 1, resetAt: now + windowMs });
    return;
  }
  current.count += 1;
  if (current.count > max) {
    throw new ApiError(429, "rate_limited", "Too many requests. Please wait a minute and try again.");
  }
}
