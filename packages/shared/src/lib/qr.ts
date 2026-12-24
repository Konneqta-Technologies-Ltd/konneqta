/**
 * QR code constants + canonical URL helpers — the platform-neutral parts of
 * the web's lib/qr.ts, shared with the mobile app so both encode the exact
 * same profile URL and paint QRs with the same spec.
 *
 * The DOM/canvas logo compositing (web lib/qr.ts) and the react-native-svg
 * composite (mobile src/lib/qr-logo.ts) stay renderer-specific — they consume
 * the constants below so the two stay visually identical.
 */

/** The production origin every QR/share URL is built on (never localhost). */
export const KONNEQTA_ORIGIN = "https://www.konneqta.com";

/**
 * Append a `?src=` attribution param without duplicating one.
 * Uses a query param only (never a fragment) so QR scanners and the web's
 * parseSource read it verbatim.
 */
export function appendSrcParam(url: string, src: string): string {
  if (url.includes("src=")) return url;
  return `${url}${url.includes("?") ? "&" : "?"}src=${src}`;
}

/**
 * Build the canonical profile URL for a card slug.
 *
 * QR codes are GENERATED ONCE and persisted as a PNG to Supabase Storage.
 * Baking the current browser origin (or a dev URL) into the image would
 * permanently encode it — so both platforms build on the production origin:
 *  - web: `getCanonicalOrigin()` prefers NEXT_PUBLIC_SITE_URL, then falls
 *    back to window.location.origin (its local wrapper lives in lib/qr.ts);
 *  - mobile: KONNEQTA_ORIGIN directly.
 */
export function canonicalProfileUrl(
  cardSlug: string,
  origin: string = KONNEQTA_ORIGIN
): string {
  return `${origin.replace(/\/$/, "")}/${cardSlug}`;
}

/** QR paint spec shared by both renderers. */
export const QR_SPEC = {
  /** Quiet-zone margin in modules. */
  margin: 2,
  /** Pixel size of the generated PNG square. */
  size: 480,
  /** Colors for the PLAIN (non-Pro) QR rendered on the fly. */
  plainColors: { dark: "#18181b", light: "#FFFFFF" },
  /** Colors for the canonical stored QR. */
  storedColors: { dark: "#000000", light: "#FFFFFF" },
  /**
   * Error correction: "M" plain, "H" when a logo is composited into the
   * center (~20% of the code masked) so it still scans reliably.
   */
  levels: { plain: "M", withLogo: "H" },
  /** Logo composite geometry (fractions of the QR size). */
  logo: {
    /** Logo box side = 20% of the QR size, centered. */
    boxRatio: 0.2,
    /** White pad around the logo = 12% of the logo box. */
    padRatio: 0.12,
    /** Pad corner radius = 1.2 × pad. */
    radiusFactor: 1.2,
  },
} as const;
