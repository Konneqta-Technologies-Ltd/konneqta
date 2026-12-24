/**
 * Entitlements — the READ side now lives in
 * @konneqta/shared/lib/entitlements (the single source of truth shared with
 * the mobile app). This shim keeps every existing `@/lib/entitlements`
 * import working unchanged.
 */
export * from "@konneqta/shared/lib/entitlements";
