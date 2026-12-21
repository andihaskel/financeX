import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import {
  LAST_ACTIVITY_COOKIE,
  isIdleExpired,
  lastActivityCookieOptions,
  parseLastActivity,
} from "@/lib/auth/idle";
import { createClient, getUser } from "@/lib/supabase/server";

export async function POST() {
  const user = await getUser();
  if (!user) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }

  const cookieStore = await cookies();
  const lastActivity = parseLastActivity(
    cookieStore.get(LAST_ACTIVITY_COOKIE)?.value
  );

  if (isIdleExpired(lastActivity)) {
    const supabase = await createClient();
    await supabase.auth.signOut();
    cookieStore.set(LAST_ACTIVITY_COOKIE, "", {
      ...lastActivityCookieOptions(),
      maxAge: 0,
    });
    return NextResponse.json({ ok: false, idle: true }, { status: 401 });
  }

  cookieStore.set(
    LAST_ACTIVITY_COOKIE,
    String(Date.now()),
    lastActivityCookieOptions()
  );
  return NextResponse.json({ ok: true });
}
