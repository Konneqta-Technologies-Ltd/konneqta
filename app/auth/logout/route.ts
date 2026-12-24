// c:/Users/HP/Desktop/konneqta/app/auth/logout/route.ts
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { KONNEQTA_AUTH_COOKIE_NAME } from "@/lib/supabase/config";

export async function POST() {
  const supabase = await createClient();
  await supabase.auth.signOut();

  const response = NextResponse.redirect(
    new URL("/", process.env.NEXT_PUBLIC_SITE_URL!),
  );

  // Explicitly clear only konneqta's auth cookies
  response.cookies.delete(KONNEQTA_AUTH_COOKIE_NAME);
  response.cookies.delete(`${KONNEQTA_AUTH_COOKIE_NAME}-code-verifier`);

  return response;
}
