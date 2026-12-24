/**
 * Social platforms — the SINGLE SOURCE OF TRUTH for the platform catalogue
 * and the link resolver, shared by the web app (lib/social-platforms.ts adds
 * the react-icons glyphs) and the mobile app (src/lib/social-platforms.ts
 * adds the @expo/vector-icons FontAwesome6 glyph names).
 *
 * This module is pure: no React, no react-icons — the renderer-specific
 * icon maps stay in each app, keyed by the platform id.
 */

import { isSafeEmailValue, isSafeHttpUrl } from "./url-validation";

export type SocialPlatformMeta = {
  id: string;
  label: string;
  /** Compact label shown under the icon on the card back (defaults to label). */
  shortLabel?: string;
  placeholder: string;
  /**
   * Official base URL prepended when the user enters a shorthand handle
   * ("@handle" or bare "handle") instead of a full link — e.g.
   * "https://www.instagram.com/" + "emeka" → "https://www.instagram.com/emeka".
   * Domain-pinned: the handle is charset-sanitized, so shorthand links can
   * only ever point at the real platform. Absent → a full https:// URL is
   * required (website / custom link / WeChat).
   */
  urlPrefix?: string;
};

/**
 * Catalogue of platforms users can attach to their profile.
 * Order here is the order shown in the onboarding dropdown (both apps).
 */
export const SOCIAL_PLATFORM_META: SocialPlatformMeta[] = [
  {
    id: "website",
    label: "My Website",
    shortLabel: "Website",
    placeholder: "https://your-site.com",
  },
  {
    id: "linkedin",
    label: "LinkedIn",
    placeholder: "@yourhandle — or paste a full link",
    urlPrefix: "https://www.linkedin.com/in/",
  },
  {
    id: "github",
    label: "GitHub",
    placeholder: "@yourhandle — or paste a full link",
    urlPrefix: "https://github.com/",
  },
  {
    id: "twitter",
    label: "X (Twitter)",
    shortLabel: "X",
    placeholder: "@yourhandle — or paste a full link",
    urlPrefix: "https://x.com/",
  },
  {
    id: "instagram",
    label: "Instagram",
    placeholder: "@yourhandle — or paste a full link",
    urlPrefix: "https://www.instagram.com/",
  },
  {
    id: "youtube",
    label: "YouTube",
    placeholder: "@yourhandle — or paste a full link",
    // Handles live at youtube.com/@handle — the '@' is part of the path.
    // Legacy /c/, /user/, /channel/ URLs still work via full-link paste.
    urlPrefix: "https://www.youtube.com/@",
  },
  {
    id: "tiktok",
    label: "TikTok",
    placeholder: "@yourhandle — or paste a full link",
    urlPrefix: "https://www.tiktok.com/@",
  },
  {
    id: "facebook",
    label: "Facebook",
    placeholder: "@yourname — or paste a full link",
    urlPrefix: "https://www.facebook.com/",
  },
  {
    id: "reddit",
    label: "Reddit",
    placeholder: "@username — or paste a full link",
    urlPrefix: "https://www.reddit.com/user/",
  },
  {
    id: "telegram",
    label: "Telegram",
    placeholder: "@username — or paste a full link",
    urlPrefix: "https://t.me/",
  },
  {
    id: "snapchat",
    label: "Snapchat",
    placeholder: "@username — or paste a full link",
    urlPrefix: "https://www.snapchat.com/add/",
  },
  {
    id: "wechat",
    label: "WeChat",
    // No public profile-URL scheme → shorthand unavailable, full link only.
    placeholder: "https://...your-wechat-link",
  },
  {
    id: "whatsapp",
    label: "WhatsApp",
    // wa.me links take the number WITHOUT the '+' (official format):
    // "+234 801 234 5678" → "https://wa.me/2348012345678".
    placeholder: "+234 801 234 5678 — or paste a wa.me link",
  },
  {
    id: "calendly",
    label: "Calendly",
    placeholder: "@yourname — or paste a full link",
    urlPrefix: "https://calendly.com/",
  },
  {
    id: "email",
    label: "Email",
    placeholder: "you@email.com",
  },
  {
    id: "other",
    label: "Custom Link",
    shortLabel: "Link",
    placeholder: "https://...",
  },
];

export const PLATFORM_META_MAP: Record<string, SocialPlatformMeta> =
  Object.fromEntries(SOCIAL_PLATFORM_META.map((p) => [p.id, p]));

/**
 * Allowlist for shorthand handles: letters, digits, dots, underscores,
 * hyphens — 1–64 chars. Everything else (slashes, '?', '#', '=', spaces,
 * '%', …) is rejected, so a shorthand can NEVER smuggle a path, query, or
 * scheme past the platform prefix. This is what makes "@handle" links the
 * SAFEST links on the card: they are domain-pinned to the official platform.
 */
const HANDLE_RE = /^[A-Za-z0-9._-]{1,64}$/;

/**
 * Resolve what the user typed for a social link into the canonical value to
 * STORE (always a full https:// URL — except email, which stays a raw
 * address so it satisfies the DB CHECK constraint and mailto: rendering).
 *
 * Accepted inputs per platform:
 * - "https?://…" (full link)     → kept as-is after the http(s)-only safety
 *                                  check (works for EVERY platform — pasted
 *                                  links like facebook.com/profile.php?id=…
 *                                  or YouTube /c/… still work).
 * - "instagram.com/emeka" (no     → https:// added, then the same safety
 *   scheme, has a path)             check — scheme-less pastes just work.
 * - "@handle" / bare "handle"     → platform.urlPrefix + sanitized handle
 *                                   (only for platforms defining urlPrefix).
 * - WhatsApp "+234 801 234 5678"
 *   (any spacing/dashes)          → https://wa.me/2348012345678 — the '+'
 *                                   and formatting are stripped (wa.me's
 *                                   official format takes bare digits, and a
 *                                   leading 0 (local-only number) is rejected
 *                                   since it can never resolve).
 * - Email                         → raw address kept (mailto: is added at
 *                                   render time by safeHref).
 *
 * Returns null when the input can't be resolved safely — callers must skip
 * the row AND tell the user (never drop silently).
 */
export function resolveSocialLinkInput(
  platformId: string,
  raw: string
): string | null {
  const input = raw.trim();
  if (!input) return null;

  // Email keeps its raw-address form; isSafeEmailValue blocks dangerous
  // schemes (javascript:, data:, …) AND requires the full email shape.
  if (platformId === "email") {
    return isSafeEmailValue(input) ? input : null;
  }

  // Full URL passthrough — one uniform rule for every platform. The scheme
  // gate (http/https ONLY) is the XSS barrier for pasted links.
  if (/^https?:\/\//i.test(input)) {
    return isSafeHttpUrl(input) ? input : null;
  }

  // WhatsApp shorthand: a phone number in international format.
  if (platformId === "whatsapp") {
    const digits = input.replace(/\D/g, "");
    // E.164: 8–15 digits; country codes never start with 0, so a number
    // that does is local-only and unusable as a wa.me link.
    if (digits.length < 8 || digits.length > 15 || digits.startsWith("0")) {
      return null;
    }
    return `https://wa.me/${digits}`;
  }

  // Scheme-less URL paste ("instagram.com/emeka", "youtube.com/@you") —
  // extremely common when users copy from a browser bar. Add the https://
  // scheme and apply the same safety gate. Anything with a path separator
  // is a URL, not a handle (handles never contain "/"); dot-only values
  // (e.g. "emeka.business") stay handles — dots are legal in them.
  if (input.includes("/")) {
    const candidate = `https://${input.replace(/^\/+/, "")}`;
    return isSafeHttpUrl(candidate) ? candidate : null;
  }

  // Handle shorthand for platforms with a known profile-URL prefix:
  // "@yourhandle" or "yourhandle" → prefix + sanitized handle (domain-pinned).
  const platform = PLATFORM_META_MAP[platformId];
  if (platform?.urlPrefix) {
    const handle = input.replace(/^@/, "").trim();
    return HANDLE_RE.test(handle) ? platform.urlPrefix + handle : null;
  }

  // No shorthand for this platform (website / custom link / WeChat):
  // a full https:// URL is required.
  return null;
}

/**
 * Caption rule from the web's ProfileCard (and the mobile card backs): the
 * user's custom name (Custom Link entries) → compact platform name → full
 * platform label → capitalized platform id as the last resort.
 */
export function platformCaption(
  platformId: string,
  customLabel?: string | null
): string {
  return (
    (platformId === "other" && customLabel?.trim()) ||
    PLATFORM_META_MAP[platformId]?.shortLabel ||
    PLATFORM_META_MAP[platformId]?.label ||
    platformId.charAt(0).toUpperCase() + platformId.slice(1)
  );
}

/** A resolved link ready to insert into social_links (card_id added by callers). */
export type PreparedSocialLink = {
  platform: string;
  url: string;
  label: string | null;
};

export type PreparedLinks = {
  links: PreparedSocialLink[];
  skippedCount: number;
};

/**
 * Resolve + validate every filled row, counting the ones that can't be
 * resolved so callers can TELL the user (web parity — links used to vanish
 * silently, looking like a save bug). Untouched empty rows are ignored.
 */
export function prepareSocialLinks(
  links: { platform: string; url: string; label?: string | null }[]
): PreparedLinks {
  const prepared: PreparedSocialLink[] = [];
  let skippedCount = 0;
  for (const link of links) {
    const trimmed = link.url.trim();
    if (!trimmed) continue;
    const resolved = resolveSocialLinkInput(link.platform, trimmed);
    if (!resolved) {
      skippedCount++;
      continue;
    }
    prepared.push({
      platform: link.platform,
      url: resolved,
      label: link.platform === "other" && link.label?.trim() ? link.label.trim() : null,
    });
  }
  return { links: prepared, skippedCount };
}
