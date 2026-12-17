'use client';

import Script from 'next/script';
import { useEffect, useRef, useState } from 'react';

/**
 * Cloudflare Turnstile widget — the CAPTCHA gate for signup.
 *
 * Renders NOTHING unless NEXT_PUBLIC_TURNSTILE_SITE_KEY is configured, so
 * deploys without CAPTCHA keys behave exactly as before. When the key is
 * set: load the challenge script lazily, render the invisible/managed
 * widget, and stream the token up via onToken. The token is then passed to
 * supabase.auth.signUp({ captchaToken }) — SUPABASE AUTH verifies it
 * server-side against the CAPTCHA secret configured in the dashboard
 * (Auth → CAPTCHA → Cloudflare Turnstile). No custom endpoint needed.
 */
declare global {
  interface Window {
    turnstile?: {
      render: (el: HTMLElement, options: Record<string, unknown>) => string;
      reset: (widgetId?: string) => void;
    };
  }
}

export const TURNSTILE_SITE_KEY =
  process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? '';

export default function Turnstile({
  onToken,
}: {
  onToken: (token: string | null) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const widgetIdRef = useRef<string | null>(null);
  const [scriptReady, setScriptReady] = useState(false);

  useEffect(() => {
    if (!TURNSTILE_SITE_KEY) return;
    if (!scriptReady || !containerRef.current || !window.turnstile) return;
    if (widgetIdRef.current !== null) return;

    widgetIdRef.current = window.turnstile.render(containerRef.current, {
      sitekey: TURNSTILE_SITE_KEY,
      callback: (token: string) => onToken(token),
      'expired-callback': () => onToken(null),
      'error-callback': () => onToken(null),
    });
  }, [scriptReady, onToken]);

  if (!TURNSTILE_SITE_KEY) return null;

  return (
    <>
      <Script
        src="https://challenges.cloudflare.com/turnstile/v0/api.js"
        strategy="lazyOnload"
        onReady={() => setScriptReady(true)}
      />
      <div ref={containerRef} className="flex justify-center py-2" />
    </>
  );
}
