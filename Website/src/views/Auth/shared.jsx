"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ROUTES } from "@/routes/paths";
import { useAuthStore } from "@/store/authStore";
import { useSyncStore } from "@/store/customerSync";

const NEXT_KEY = "ssg-after-login";
// Only same-site paths are followed after login.
const safe = (next) => (next && /^\/(?![/\\])/.test(next) ? next : "");

// Remembers ?next= across the login and register pages.
function rememberNext() {
  const next = safe(new URLSearchParams(window.location.search).get("next"));
  try { if (next) sessionStorage.setItem(NEXT_KEY, next); } catch { /* storage unavailable */ }
  return next;
}

function takeNext() {
  let next = rememberNext();
  try {
    next ||= safe(sessionStorage.getItem(NEXT_KEY));
    sessionStorage.removeItem(NEXT_KEY);
  } catch { /* storage unavailable */ }
  return next || ROUTES.home;
}

// Signed-in shoppers leave the auth pages once their cart is synced.
export function useRedirectIfSignedIn() {
  const router = useRouter();
  const signedIn = useAuthStore((s) => s.isLoggedIn);
  const synced = useSyncStore((s) => s.ready);

  useEffect(() => { rememberNext(); }, []);
  useEffect(() => {
    if (!signedIn || !synced) return;
    // The effect can rerun after navigation has started; don't redirect twice.
    if (![ROUTES.login, ROUTES.register].includes(window.location.pathname)) return;
    router.replace(takeNext());
  }, [signedIn, synced, router]);
}

export function AuthFooter({ text, href, label }) {
  return (
    <div className="mt-6 space-y-3 text-center text-sm text-muted-strong">
      <p>{text} <Link href={href} replace className="font-bold text-primary hover:underline">{label}</Link></p>
      <Link href={ROUTES.home} onClick={() => takeNext()} className="inline-block font-semibold hover:text-primary">Continue as guest</Link>
    </div>
  );
}
