/**
 * URL safety helpers — the SINGLE SOURCE OF TRUTH shared by the web app
 * (Next.js, lib/url-validation.ts re-exports this) and the mobile app
 * (Expo/React Native, src/lib/url-validation.ts re-exports this).
 *
 * Client-side validation is convenience only — the real security barrier is
 * the DB CHECK constraint (supabase/security-hardening.sql on the web).
 * These helpers exist to give users fast feedback and to provide
 * defense-in-depth at render time (ProfileCard / My Card) in case bad data
 * slips through.
 *
 * NOTE — email strictness: this module uses the MOBILE's stricter
 * `isSafeEmailValue` (requires a full `x@y.z` shape, not just scheme
 * blocking). Both databases expect a RAW email in social_links.url (the DB
 * CHECK rejects mailto:), and the strict shape excludes every dangerous
 * URI scheme by construction — so web adopting it is a pure tightening,
 * never a regression for valid input.
 */

/**
 * Returns true ONLY for http: or https: URLs.
 * Rejects javascript:, data:, vbscript:, file:, and anything else.
 */
export function isSafeHttpUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

/**
 * Returns true if the value is safe to store as an email-platform link.
 * The DB CHECK constraint expects a raw email (NOT a mailto: URL), so we
 * require the full email shape — which also excludes every dangerous URI
 * scheme (javascript:, data:, vbscript:, file:) by construction.
 */
export function isSafeEmailValue(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (/^(javascript|data|vbscript|file):/i.test(trimmed)) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
}

/**
 * Sanitize a URL for rendering/opening.
 * Returns a safe URL or null if the input is dangerous.
 *
 * For email-type links the caller wraps the value in `mailto:` themselves
 * (web: href, mobile: Linking.openURL), so we only check the raw value is a
 * safe email.
 */
export function safeHref(url: string, isEmail: boolean): string | null {
  const trimmed = url.trim();
  if (!trimmed) return null;

  if (isEmail) {
    return isSafeEmailValue(trimmed) ? `mailto:${trimmed}` : null;
  }

  return isSafeHttpUrl(trimmed) ? trimmed : null;
}

/**
 * Returns true only if the URL points at the Konneqta app domain.
 *
 * This is the SECURITY GATE for the QR scanner: a decoded QR must resolve
 * to a Konneqta profile URL before we navigate to it. Anything else
 * (external sites, phishing URLs, malformed strings) is rejected.
 *
 * Accepts both "konneqta.com" and "www.konneqta.com" (and localhost for dev).
 */
export function isKonneqtaUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (!isSafeHttpUrl(trimmed)) return false;
  try {
    const parsed = new URL(trimmed);
    const allowedHosts = [
      "konneqta.com",
      "www.konneqta.com",
      "localhost",
      "127.0.0.1",
    ];
    return allowedHosts.includes(parsed.hostname);
  } catch {
    return false;
  }
}

/**
 * Extract the username/path segment from a Konneqta URL.
 * Returns null if the URL isn't a valid Konneqta profile URL.
 *
 * e.g. "https://konneqta.com/emeka" → "emeka"
 *      "https://konneqta.com/emeka/edit" → "emeka" (first segment only)
 */
export function extractKonneqtaPath(url: string): string | null {
  if (!isKonneqtaUrl(url)) return null;
  try {
    const parsed = new URL(url);
    const segments = parsed.pathname.split("/").filter(Boolean);
    return segments[0] ?? null;
  } catch {
    return null;
  }
}

/**
 * Allowed image MIME types for web uploads (avatars + logos).
 * SVG is EXCLUDED because it can carry <script> tags → stored XSS.
 */
export const ALLOWED_IMAGE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

/**
 * Allowed file extensions for uploaded images (both platforms).
 * Used to sanitize the path before constructing the storage key.
 */
export const ALLOWED_IMAGE_EXTENSIONS = [
  "jpg",
  "jpeg",
  "png",
  "webp",
] as const;

/**
 * Sanitize a file extension for use in a storage path.
 * Returns the extension if it's in the allowlist, otherwise falls back to "png".
 */
export function safeFileExtension(filename: string): string {
  const rawExt = (filename.split(".").pop() || "").toLowerCase();
  return (ALLOWED_IMAGE_EXTENSIONS as readonly string[]).includes(rawExt)
    ? rawExt
    : "png";
}

/**
 * Extract the storage object path from a Supabase public URL.
 * e.g. "https://xyz.supabase.co/storage/v1/object/public/avatars/uid/avatar.jpg?t=123"
 *   → "uid/avatar.jpg"
 * Returns null if the URL isn't a valid Supabase storage URL for that bucket.
 * (Used for orphan cleanup when a card image is replaced or removed.)
 */
export function extractStoragePath(url: string, bucket: string): string | null {
  try {
    const parsed = new URL(url);
    const marker = `/object/public/${bucket}/`;
    const idx = parsed.pathname.indexOf(marker);
    if (idx === -1) return null;
    return parsed.pathname.slice(idx + marker.length);
  } catch {
    return null;
  }
}
