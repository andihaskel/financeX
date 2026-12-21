"use server";

import { cookies, headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import {
  LAST_ACTIVITY_COOKIE,
  lastActivityCookieOptions,
} from "@/lib/auth/idle";
import { createClient } from "@/lib/supabase/server";

async function markSessionActivity() {
  const cookieStore = await cookies();
  cookieStore.set(
    LAST_ACTIVITY_COOKIE,
    String(Date.now()),
    lastActivityCookieOptions()
  );
}

async function clearSessionActivity() {
  const cookieStore = await cookies();
  cookieStore.set(LAST_ACTIVITY_COOKIE, "", {
    ...lastActivityCookieOptions(),
    maxAge: 0,
  });
}

function getSiteOrigin(headerStore: Headers): string {
  const host = headerStore.get("x-forwarded-host") ?? headerStore.get("host");
  const proto = headerStore.get("x-forwarded-proto") ?? "https";
  if (!host) {
    return process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  }
  return `${proto}://${host}`;
}

export async function signIn(formData: FormData): Promise<void> {
  const supabase = await createClient();

  const email = String(formData.get("email") ?? "");
  const password = String(formData.get("password") ?? "");
  const redirectTo = String(formData.get("redirect") ?? "/apps");

  const { error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) {
    redirect(`/login?error=${encodeURIComponent(error.message)}`);
  }

  await markSessionActivity();
  redirect(redirectTo);
}

export async function requestPasswordReset(formData: FormData): Promise<void> {
  const supabase = await createClient();
  const email = String(formData.get("email") ?? "").trim();

  if (!email) {
    redirect(`/forgot-password?error=${encodeURIComponent("Email is required")}`);
  }

  const headerStore = await headers();
  const origin = getSiteOrigin(headerStore);

  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${origin}/auth/callback?next=/reset-password`,
  });

  if (error) {
    redirect(`/forgot-password?error=${encodeURIComponent(error.message)}`);
  }

  redirect("/forgot-password?sent=1");
}

export async function updatePassword(formData: FormData): Promise<void> {
  const supabase = await createClient();
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm") ?? "");

  if (password.length < 6) {
    redirect(
      `/reset-password?error=${encodeURIComponent("Password must be at least 6 characters")}`
    );
  }

  if (password !== confirm) {
    redirect(`/reset-password?error=${encodeURIComponent("Passwords do not match")}`);
  }

  const { error } = await supabase.auth.updateUser({ password });

  if (error) {
    redirect(`/reset-password?error=${encodeURIComponent(error.message)}`);
  }

  redirect("/login?reset=1");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  await clearSessionActivity();
  revalidatePath("/", "layout");
  redirect("/login");
}

export async function signOutIdle() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  await clearSessionActivity();
  revalidatePath("/", "layout");
  redirect("/login?reason=idle");
}
