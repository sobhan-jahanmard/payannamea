import { ApiError, errorResponse } from "./http";
import { getRateLimitIp } from "./phone";

/**
 * Route-level rate limiting, in the spirit of NestJS `@Throttle()`:
 *
 *   export const POST = throttle({ name: "phone-status", limit: 10, ttl: HOUR }, async (request) => { ... });
 *
 * Counts requests per key (by default the client IP set by Vercel) in a fixed window,
 * in this server instance's memory. When the limit is exceeded the handler is not
 * called and a 429 with `Retry-After` is returned. Requests without a key are not limited.
 */
export interface ThrottleOptions {
  /** Unique bucket name, usually the route; separate routes never share a count. */
  name: string;
  /** Maximum requests per key in each window. */
  limit: number;
  /** Window length in milliseconds. */
  ttl: number;
  /** Key to count by; defaults to the client IP. Return null to skip limiting. */
  key?: (request: Request) => string | null;
  /** Message shown to the user when limited. */
  message?: string;
}

export const SECOND = 1000;
export const MINUTE = 60 * SECOND;
export const HOUR = 60 * MINUTE;

export const RATE_LIMITED_CODE = "rate_limited";
export const RATE_LIMITED_MESSAGE = "تعداد درخواست‌ها از این اینترنت زیاد بوده است؛ لطفاً کمی بعد دوباره تلاش کنید.";

const MAX_BUCKETS = 50_000;
const buckets = new Map<string, { count: number; resetAt: number }>();

function prune(now: number): void {
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key);
  }
}

/** Records one hit; returns whether it is allowed and the window state. */
export function hitThrottle(bucketKey: string, limit: number, ttl: number) {
  const now = Date.now();
  if (buckets.size > MAX_BUCKETS) prune(now);
  let bucket = buckets.get(bucketKey);
  if (!bucket || bucket.resetAt <= now) {
    bucket = { count: 0, resetAt: now + ttl };
    buckets.set(bucketKey, bucket);
  }
  const allowed = bucket.count < limit;
  if (allowed) bucket.count += 1;
  return { allowed, remaining: Math.max(0, limit - bucket.count), resetAt: bucket.resetAt };
}

export function throttle<Args extends unknown[]>(
  options: ThrottleOptions,
  handler: (request: Request, ...args: Args) => Promise<Response>
): (request: Request, ...args: Args) => Promise<Response> {
  return async (request, ...args) => {
    const key = (options.key ?? getRateLimitIp)(request);
    if (key === null) return handler(request, ...args);

    const { allowed, remaining, resetAt } = hitThrottle(`${options.name}:${key}`, options.limit, options.ttl);
    const headers = {
      "X-RateLimit-Limit": String(options.limit),
      "X-RateLimit-Remaining": String(remaining),
      "X-RateLimit-Reset": String(Math.ceil(resetAt / 1000))
    };
    if (!allowed) {
      const response = errorResponse(new ApiError(429, options.message ?? RATE_LIMITED_MESSAGE, RATE_LIMITED_CODE));
      response.headers.set("Retry-After", String(Math.max(1, Math.ceil((resetAt - Date.now()) / 1000))));
      for (const [name, value] of Object.entries(headers)) response.headers.set(name, value);
      return response;
    }
    const response = await handler(request, ...args);
    for (const [name, value] of Object.entries(headers)) {
      if (!response.headers.has(name)) response.headers.set(name, value);
    }
    return response;
  };
}

/** Test hook: clear every bucket. */
export function resetThrottleForTests(): void {
  buckets.clear();
}
