import { createClient } from "@/lib/supabase/server";
import {
  LAST_ACTIVITY_COOKIE,
  lastActivityCookieOptions,
} from "@/lib/auth/idle";
import { NextResponse } from "next/server";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = searchParams.get("next") ?? "/apps";

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      const response = NextResponse.redirect(`${origin}${next}`);
      response.cookies.set(
        LAST_ACTIVITY_COOKIE,
        String(Date.now()),
        lastActivityCookieOptions()
      );
      return response;
    }
  }

  return NextResponse.redirect(
    `${origin}/login?error=${encodeURIComponent("Could not verify reset link")}`
  );
}
