import type { Context, MiddlewareHandler } from "hono";
import { routePath } from "hono/route";
import { isRateLimitEnabled } from "../config/rate-limit";
import { rateLimitRepository } from "../repository/rate-limit.repository";
import { ErrorCode, TooManyRequestsError } from "../types/errors";
import { clientIpFor, UNKNOWN_CLIENT_IP } from "../utils/client-ip";
import { logger } from "../utils/logger";

/** How often the expired-row sweep is allowed to run, at most. */
const SWEEP_INTERVAL_MS = 60 * 60 * 1000;
/** Rows older than this can no longer belong to any live window. */
const SWEEP_HORIZON_MS = 24 * 60 * 60 * 1000;

let lastSweep = 0;

/**
 * Fixed-window limit for routes that are open to anyone.
 *
 * Better Auth covers its own subtree (see `rateLimit` in config/auth.ts); this is
 * for the business endpoints that answer before a session exists — where an
 * unlimited caller can either enumerate (invitation codes) or make the server do
 * real work for free (match validation).
 *
 * Keyed by route and client address, the latter resolved without trusting anything
 * the caller sends — see utils/client-ip and TRUSTED_PROXY_HOPS.
 */
export function rateLimit(options: {
  /** Window length in seconds. */
  window: number;
  /** Requests allowed per window, per client. */
  max: number;
  /** Who is counted, when the caller is known better than by their address. */
  client?: (c: Context) => string;
}): MiddlewareHandler {
  return async (c, next) => {
    // Armed on the same terms as Better Auth's own limiter, so the two never
    // disagree about whether this instance limits anything.
    if (!isRateLimitEnabled()) return await next();

    // Resolution lives in utils/client-ip so this limiter, Better Auth's own and the
    // error log all name the same caller — see TRUSTED_PROXY_HOPS. Callers that
    // cannot be placed collapse onto one shared window, which fails closed.
    const address = options.client?.(c) ?? clientIpFor(c) ?? UNKNOWN_CLIENT_IP;
    const key = `route:${c.req.method}:${routePath(c)}:${address}`;

    let verdict: { allowed: boolean; retryAfter: number };
    try {
      verdict = await rateLimitRepository.consume(key, options.window, options.max);
    } catch (error) {
      // A limiter that cannot reach the database must not take the endpoint down
      // with it. Let the request through and say so.
      logger.error({ err: error, key }, "Rate limit check failed — allowing the request");
      return await next();
    }

    if (!verdict.allowed) {
      // Both spellings of the same number: `Retry-After` is the standard one, and the
      // body carries it too so a client that cannot read the header — a browser is
      // only handed the headers CORS exposes — still knows how long to wait.
      c.header("Retry-After", String(verdict.retryAfter));
      throw new TooManyRequestsError(ErrorCode.TOO_MANY_REQUESTS, {
        retryAfter: verdict.retryAfter,
      });
    }

    void sweepOccasionally();
    await next();
  };
}

async function sweepOccasionally(): Promise<void> {
  const now = Date.now();
  if (now - lastSweep < SWEEP_INTERVAL_MS) return;
  lastSweep = now;

  try {
    await rateLimitRepository.deleteExpired(now - SWEEP_HORIZON_MS);
  } catch (error) {
    logger.warn({ err: error }, "Failed to sweep expired rate limit rows");
  }
}
