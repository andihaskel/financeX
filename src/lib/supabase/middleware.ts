import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import {
  LAST_ACTIVITY_COOKIE,
  isIdleExpired,
  lastActivityCookieOptions,
  parseLastActivity,
} from "@/lib/auth/idle";
import { getSupabasePublishableKey, getSupabaseUrl } from "@/lib/supabase/env";

const protectedPrefixes = [
  "/apps",
  "/home",
  "/month",
  "/movements",
  "/control",
  "/transactions",
  "/target",
  "/wealth",
  "/plan",
  "/budget",
  "/import",
  "/review",
  "/rules",
  "/settings",
  "/dashboard",
];

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(
    getSupabaseUrl(),
    getSupabasePublishableKey(),
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const pathname = request.nextUrl.pathname;
  const isAuthRoute =
    pathname.startsWith("/login") ||
    pathname.startsWith("/signup") ||
    pathname.startsWith("/forgot-password");
  const isResetPassword = pathname.startsWith("/reset-password");
  const isProtectedRoute = protectedPrefixes.some((p) => pathname.startsWith(p));

  if (user) {
    const lastActivity = parseLastActivity(
      request.cookies.get(LAST_ACTIVITY_COOKIE)?.value
    );

    if (isIdleExpired(lastActivity)) {
      await supabase.auth.signOut();
      const idleResponse = pathname.startsWith("/api/")
        ? NextResponse.json({ ok: false, idle: true }, { status: 401 })
        : NextResponse.redirect(
            new URL("/login?reason=idle", request.nextUrl.origin)
          );
      supabaseResponse.cookies.getAll().forEach((cookie) => {
        idleResponse.cookies.set(cookie.name, cookie.value, cookie);
      });
      idleResponse.cookies.set(LAST_ACTIVITY_COOKIE, "", {
        ...lastActivityCookieOptions(),
        maxAge: 0,
      });
      return idleResponse;
    }

    supabaseResponse.cookies.set(
      LAST_ACTIVITY_COOKIE,
      String(Date.now()),
      lastActivityCookieOptions()
    );
  }

  if (!user && (isProtectedRoute || isResetPassword)) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("redirect", pathname);
    return NextResponse.redirect(url);
  }

  if (user && isAuthRoute) {
    const url = request.nextUrl.clone();
    url.pathname = "/apps";
    return NextResponse.redirect(url);
  }

  if (pathname === "/") {
    const url = request.nextUrl.clone();
    url.pathname = user ? "/apps" : "/login";
    return NextResponse.redirect(url);
  }

  if (pathname === "/dashboard") {
    const url = request.nextUrl.clone();
    url.pathname = "/home";
    url.search = request.nextUrl.search;
    return NextResponse.redirect(url);
  }

  if (pathname === "/transactions") {
    const url = request.nextUrl.clone();
    url.pathname = "/movements";
    url.search = request.nextUrl.search;
    return NextResponse.redirect(url);
  }

  if (pathname === "/budget" || pathname === "/plan") {
    const url = request.nextUrl.clone();
    url.pathname = "/target";
    url.search = request.nextUrl.search;
    return NextResponse.redirect(url);
  }

  if (pathname === "/import") {
    const url = request.nextUrl.clone();
    url.pathname = "/home";
    url.searchParams.set("import", "1");
    return NextResponse.redirect(url);
  }

  if (pathname === "/rules") {
    const url = request.nextUrl.clone();
    url.pathname = "/settings";
    url.searchParams.set("section", "rules");
    return NextResponse.redirect(url);
  }

  return supabaseResponse;
}
