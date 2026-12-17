// c:/Users/HP/Desktop/konneqta/lib/supabase/server.ts
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { getSupabaseConfig, KONNEQTA_AUTH_COOKIE_NAME } from "./config";

export async function createClient() {
  const cookieStore = await cookies();
  const { url, key } = getSupabaseConfig();

  return createServerClient(url, key, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            // Only set cookies that belong to this app
            if (name.startsWith(KONNEQTA_AUTH_COOKIE_NAME)) {
              cookieStore.set(name, value, {
                ...options,
                domain:
                  process.env.NODE_ENV === "production"
                    ? "konneqta.com"
                    : undefined,
              });
            }
          });
        } catch {
          // Server Components cannot write cookies; middleware handles refresh
        }
      },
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
