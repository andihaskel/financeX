export const IDLE_TIMEOUT_MS = 60 * 60 * 1000;
export const LAST_ACTIVITY_COOKIE = "fx_last_activity";
export const ACTIVITY_STORAGE_KEY = "fx:last-activity";
export const ACTIVITY_PING_MS = 60 * 1000;

export function parseLastActivity(value: string | undefined): number | null {
  if (!value) return null;
  const timestamp = Number(value);
  if (!Number.isFinite(timestamp) || timestamp <= 0) return null;
  return timestamp;
}

export function isIdleExpired(
  lastActivity: number | null,
  now = Date.now()
): boolean {
  if (lastActivity == null) return false;
  return now - lastActivity >= IDLE_TIMEOUT_MS;
}

export function lastActivityCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  };
}
