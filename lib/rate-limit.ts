/**
 * Generic API rate limiting — atomic fixed-window counters in Postgres.
 *
 * Backed by public.rate_limit_hit (supabase/rate-limit-setup.sql): ONE
 * upsert round-trip per rule, one table row per key total (the counter
 * resets when its window expires), so this stays cheap at 10k users/day.
 *
 * FAIL-OPEN by design: if the limiter itself is unreachable, requests are
 * ALLOWED and the error is logged. Availability beats strictness for these
 * routes — a dead limiter must never take the product down.
 *
 * Server-only: every caller runs inside route handlers with the service-
 * role key. Never import from a client component.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient as createAdminClient } from "@supabase/supabase-js";

let admin: SupabaseClient | null = null;

function getAdminClient(): SupabaseClient {
  if (!admin) {
    admin = createAdminClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!,
      { auth: { autoRefreshToken: false, persistSession: false } }
    );
  }
  return admin;
}

export type RateLimitRule = {
  /** Unique bucket, e.g. `promo_redeem:${user.id}` or `contact_ip:${ip}`. */
  key: string;
  max: number;
  windowSeconds: number;
};

export type RateLimitResult =
  | { ok: true }
  | { ok: false; retryAfterSeconds: number };

/** Check every rule; the first exhausted rule rejects the request. */
export async function checkRateLimit(
  rules: RateLimitRule[]
): Promise<RateLimitResult> {
  for (const rule of rules) {
    try {
      const { data, error } = await getAdminClient().rpc("rate_limit_hit", {
        p_key: rule.key,
        p_window_seconds: rule.windowSeconds,
        p_max: rule.max,
      });

      if (error) throw error;
      if (data === false) {
        return { ok: false, retryAfterSeconds: rule.windowSeconds };
      }
    } catch (err) {
      console.error("[rate-limit] limiter unavailable — failing open:", err);
      return { ok: true };
    }
  }
  return { ok: true };
}

/**
 * Best-effort client IP for IP-keyed limits (contact form, beacons).
 * Cloudflare/Vercel put the original client first on x-forwarded-for.
 */
export function clientIpFromRequest(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0].trim();
    if (first) return first;
  }
  return req.headers.get("cf-connecting-ip") ?? "unknown";
}
