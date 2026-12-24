// c:/Users/HP/Desktop/konneqta/lib/supabase/client.ts
"use client";

import { createBrowserClient } from "@supabase/ssr";
import {
  getSupabaseConfig,
  KONNEQTA_AUTH_COOKIE_NAME,
  KONNEQTA_STORAGE_KEY,
} from "./config";

export function createClient() {
  const { url, key } = getSupabaseConfig();

  return createBrowserClient(url, key, {
    auth: {
      storageKey: KONNEQTA_STORAGE_KEY,
    },
    cookieOptions: {
      name: KONNEQTA_AUTH_COOKIE_NAME,
      domain:
        process.env.NODE_ENV === "production" ? "konneqta.com" : undefined,
      path: "/",
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
    },
  });
}
