/**
 * @konneqta/shared — pure business logic shared by the Konneqta web app
 * (Next.js) and the mobile app (Expo/React Native).
 *
 * Prefer importing via the subpath exports (both bundlers resolve them):
 *   import { isPro } from "@konneqta/shared/lib/entitlements";      // web
 *   import { isPro } from "@konneqta/shared/lib/entitlements";      // mobile
 *
 * Nothing in here may import React, react-dom, react-native, Next.js, or any
 * Node-only API — this package must stay usable from both renderers.
 */

export * from "./lib/entitlements";
export * from "./lib/qr";
export * from "./lib/social-platforms";
export * from "./lib/themes";
export * from "./lib/url-validation";
