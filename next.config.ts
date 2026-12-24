import type { NextConfig } from "next";
import fs from "fs";
import { withSentryConfig } from "@sentry/nextjs/config";
import { withSerwist } from "@serwist/turbopack";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const supabaseHost = (() => {
  try {
    return supabaseUrl ? new URL(supabaseUrl).hostname : "";
  } catch {
    return "";
  }
})();

// Expose the app version (from package.json) to both server and client. Used
// by the feedback system to tag each report with the version it was submitted
// from. Read here (build-time) so it's inlined as a static string.
const APP_VERSION = JSON.parse(fs.readFileSync("./package.json", "utf8"))
  .version as string;

const nextConfig: NextConfig = {
  transpilePackages: ["@konneqta/shared"],
  env: {
    NEXT_PUBLIC_APP_VERSION: APP_VERSION,
  },
  turbopack: {
    // Use the real filesystem path so the casing (e.g. "Desktop" vs "desktop")
    // and separators match what Turbopack's Rust core expects on Windows.
    root: fs.realpathSync(process.cwd()),
  },
  images: {
    // Next.js 16 requires an explicit qualities allowlist
    qualities: [75, 90, 100],
    // AVIF where supported (~20–30% smaller than WebP), WebP fallback.
    formats: ["image/avif", "image/webp"],
    // Optimized output (/_next/image for Supabase avatars/banners/logos) is
    // cached for at least a day — matches the brandCache policy in headers()
    // (1 day fresh + stale-while-revalidate). The upstream Cache-Control wins
    // when larger; this floor stops the default 60s TTL making every repeat
    // avatar view a CDN miss + re-optimization.
    minimumCacheTTL: 86400,
    remotePatterns: supabaseHost
      ? [
          {
            protocol: "https",
            hostname: supabaseHost,
          },
        ]
      : [],
  },
  // Redirects:
  // 1. Host-based redirect for the old Vercel domain.
  // 2. /home → / : the landing page now lives at the domain root ("/"). A
  //    permanent (308) redirect consolidates all links, bookmarks, and search
  //    equity that pointed at the old /home URL onto the canonical root.
  // 3. /tour and /waitlist → / : both pages were removed. A permanent (308)
  //    redirect (NOT a 404) consolidates any inbound links and indexed equity
  //    onto the landing page. Both are intentionally absent from
  //    app/sitemap.ts — a sitemap URL must be indexable, not a redirect.
  async redirects() {
    return [
      {
        source: "/home",
        destination: "/",
        permanent: true,
      },
      {
        source: "/tour",
        destination: "/",
        permanent: true,
      },
      {
        source: "/waitlist",
        destination: "/",
        permanent: true,
      },
      {
        source: "/:path*",
        has: [
          {
            type: "host",
            value: "konneqta.vercel.app",
          },
        ],
        destination: "https://www.konneqta.com/:path*",
        permanent: true,
      },
    ];
  },
  // Static asset cache lifetimes. Content-hashed /_next assets are already
  // immutable-1y; these rules cover UNVERSIONED brand assets in /public,
  // which Render serves with a bare max-age=14400 (4h — the PageSpeed
  // "efficient cache lifetimes" finding). Policy: 1 day fresh + 7-day
  // stale-while-revalidate — a replaced file (e.g. k-logo.png) propagates
  // within a day while Cloudflare serves-and-refreshes stale copies in
  // between. Version filenames (k-logo-v2.png) if a longer fresh window is
  // ever needed.
  async headers() {
    const brandCache = [
      {
        key: "Cache-Control",
        value: "public, max-age=86400, stale-while-revalidate=604800",
      },
    ];

    // ── Security headers — applied to EVERY route (APIs included) ────────
    // CSP allowlist = the only third-party origins this app actually uses:
    //   • Flutterwave inline checkout (v3.js script + payment iframe)
    //   • Google Analytics gtag (consent-gated loader)
    //   • Cloudflare Turnstile (CAPTCHA, consent-free, challenges.cloudflare.com)
    //   • Sentry client ingest (see instrumentation-client.ts DSN)
    //   • Supabase (images + API), from NEXT_PUBLIC_SUPABASE_URL
    // Fonts are self-hosted by next/font; Vercel Analytics is same-origin.
    // 'unsafe-inline' scripts are required by Next.js hydration; 'unsafe-eval'
    // is dev-only (React refresh). If the Sentry DSN is ever rotated, update
    // the connect-src ingest host below.
    const supabaseConnect = supabaseHost ? ` https://${supabaseHost}` : "";
    const isDev = process.env.NODE_ENV !== "production";
    const securityHeaders = [
      {
        key: "Content-Security-Policy",
        value: [
          "default-src 'self'",
          "base-uri 'self'",
          "object-src 'none'",
          "frame-ancestors 'none'",
          `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""} https://checkout.flutterwave.com https://www.googletagmanager.com https://challenges.cloudflare.com`,
          "style-src 'self' 'unsafe-inline'",
          "font-src 'self' data:",
          `img-src 'self' data: blob:${supabaseConnect}`,
          `connect-src 'self'${supabaseConnect} https://o4511702036905984.ingest.de.sentry.io https://www.google-analytics.com https://region1.google-analytics.com https://challenges.cloudflare.com`,
          "worker-src 'self'",
          "frame-src https://checkout.flutterwave.com https://challenges.cloudflare.com",
          "form-action 'self'",
          "upgrade-insecure-requests",
        ].join("; "),
      },
      {
        key: "Strict-Transport-Security",
        value: "max-age=63072000; includeSubDomains; preload",
      },
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "X-Frame-Options", value: "DENY" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      {
        key: "Permissions-Policy",
        value: "camera=(self), microphone=(), geolocation=()",
      },
    ];
    return [
      {
        // Every route — pages AND API responses (defense-in-depth on JSON).
        source: "/:path*",
        headers: securityHeaders,
      },
      {
        // Apple Universal Links verification (AASA). The file lives in
        // public/.well-known WITHOUT an extension, so the static handler
        // would serve it as octet-stream — Apple requires JSON. Replaced
        // placeholders must carry the real Apple Team ID before the
        // production build ships (see docs/mobile-api.md "Known gaps").
        source: "/.well-known/apple-app-site-association",
        headers: [
          { key: "Content-Type", value: "application/json" },
          { key: "Cache-Control", value: "public, max-age=300" },
        ],
      },
      {
        // Android App Links verification. .json already serves as
        // application/json; pinned here with a short TTL so cert rotation
        // propagates quickly.
        source: "/.well-known/assetlinks.json",
        headers: [
          { key: "Content-Type", value: "application/json" },
          { key: "Cache-Control", value: "public, max-age=300" },
        ],
      },
      {
        // Root-level images/icons (banner.png, k-logo.png, favicons, …).
        source: "/:file.(png|jpg|jpeg|svg|webp|ico)",
        headers: brandCache,
      },
      {
        source: "/icons/:file*",
        headers: brandCache,
      },
      {
        source: "/banners/:file*",
        headers: brandCache,
      },
    ];
  },
};

// @serwist/turbopack wraps the Next config to enable Turbopack-native service
// worker compilation. The SW source lives at app/sw.ts and is served by the
// route handler at app/serwist/route.ts (output: /serwist.js).
// This works with Next.js 16's default Turbopack for both dev and build.
export default withSentryConfig(withSerwist(nextConfig), {
  // For all available options, see:
  // https://www.npmjs.com/package/@sentry/webpack-plugin#options

  org: "konneqta",

  project: "javascript-nextjs",

  // Only print logs for uploading source maps in CI
  silent: !process.env.CI,

  // For all available options, see:
  // https://docs.sentry.io/platforms/javascript/guides/nextjs/manual-setup/

  // Upload a larger set of source maps for prettier stack traces (increases build time)
  widenClientFileUpload: true,

  // Uncomment to route browser requests to Sentry through a Next.js rewrite to circumvent ad-blockers.
  // This can increase your server load as well as your hosting bill.
  // Note: Check that the configured route will not match with your Next.js middleware, otherwise reporting of client-
  // side errors will fail.
  // tunnelRoute: "/monitoring",

  webpack: {
    // Enables automatic instrumentation of Vercel Cron Monitors. (Does not yet work with App Router route handlers.)
    // See the following for more information:
    // https://docs.sentry.io/product/crons/
    // https://vercel.com/docs/cron-jobs
    automaticVercelMonitors: true,

    // Tree-shaking options for reducing bundle size
    treeshake: {
      // Automatically tree-shake Sentry logger statements to reduce bundle size
      removeDebugLogging: true,
    },
  },
});
