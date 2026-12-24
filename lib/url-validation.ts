/**
 * URL safety helpers — now sourced from @konneqta/shared/lib/url-validation
 * (the single source shared with the mobile app; the email check is the
 * mobile's stricter full-shape version, a pure tightening for the web).
 *
 * This shim keeps every existing `@/lib/url-validation` import working and
 * holds the one WEB-ONLY helper: isAllowedStorageUrl reads
 * NEXT_PUBLIC_SUPABASE_URL, which doesn't exist on mobile.
 */
export * from "@konneqta/shared/lib/url-validation";

import { isSafeHttpUrl } from "@konneqta/shared/lib/url-validation";

/**
 * Returns true only if the URL points at our Supabase project host.
 *
 * Used to guard `og:image` (avatar_url) before echoing it into public
 * metadata — defense-in-depth against SSRF and spoofed external hosts.
 * The hostname is derived from NEXT_PUBLIC_SUPABASE_URL so it stays in
 * sync with the active Supabase project without hardcoding.
 */
export function isAllowedStorageUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (!isSafeHttpUrl(trimmed)) return false;
  try {
    const parsed = new URL(trimmed);
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    if (!supabaseUrl) return false;
    const supabaseHost = new URL(supabaseUrl).hostname;
    return parsed.hostname === supabaseHost;
  } catch {
    return false;
  }
}
