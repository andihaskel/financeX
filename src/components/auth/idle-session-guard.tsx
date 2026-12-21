"use client";

import { useEffect } from "react";

import { signOutIdle } from "@/app/actions/auth";
import {
  ACTIVITY_PING_MS,
  ACTIVITY_STORAGE_KEY,
  IDLE_TIMEOUT_MS,
} from "@/lib/auth/idle";
import { createClient } from "@/lib/supabase/client";

const ACTIVITY_EVENTS = [
  "pointerdown",
  "keydown",
  "scroll",
  "touchstart",
  "mousemove",
] as const;

function readStoredActivity(): number {
  const stored = Number(window.localStorage.getItem(ACTIVITY_STORAGE_KEY));
  return Number.isFinite(stored) && stored > 0 ? stored : 0;
}

function writeStoredActivity(timestamp: number) {
  window.localStorage.setItem(ACTIVITY_STORAGE_KEY, String(timestamp));
}

export function IdleSessionGuard() {
  useEffect(() => {
    const supabase = createClient();
    let active = true;
    let timeoutId = 0;
    let lastPing = 0;
    let signedIn = false;

    const remainingMs = () => {
      const lastActivity = readStoredActivity() || Date.now();
      return IDLE_TIMEOUT_MS - (Date.now() - lastActivity);
    };

    const logoutIfIdle = async () => {
      if (!active || !signedIn) return;
      if (remainingMs() > 0) {
        schedule();
        return;
      }
      signedIn = false;
      window.localStorage.removeItem(ACTIVITY_STORAGE_KEY);
      await signOutIdle();
    };

    const schedule = () => {
      window.clearTimeout(timeoutId);
      timeoutId = window.setTimeout(() => {
        void logoutIfIdle();
      }, Math.max(remainingMs(), 0));
    };

    const ping = async () => {
      const now = Date.now();
      if (now - lastPing < ACTIVITY_PING_MS) return;
      lastPing = now;
      const response = await fetch("/api/activity", { method: "POST" });
      if (response.status === 401) {
        const body = (await response.json().catch(() => null)) as
          | { idle?: boolean }
          | null;
        if (body?.idle) {
          signedIn = false;
          window.localStorage.removeItem(ACTIVITY_STORAGE_KEY);
          await signOutIdle();
        }
      }
    };

    let lastMarked = 0;
    const markActivity = () => {
      if (!signedIn) return;
      const now = Date.now();
      if (now - lastMarked < 1000) return;
      lastMarked = now;
      writeStoredActivity(now);
      schedule();
      void ping();
    };

    const onStorage = (event: StorageEvent) => {
      if (event.key === ACTIVITY_STORAGE_KEY) schedule();
    };

    const onVisibility = () => {
      if (document.visibilityState === "visible") void logoutIfIdle();
    };

    void supabase.auth.getSession().then(({ data }) => {
      if (!active || !data.session) return;
      signedIn = true;
      if (!readStoredActivity()) writeStoredActivity(Date.now());
      schedule();
      void ping();
      for (const event of ACTIVITY_EVENTS) {
        window.addEventListener(event, markActivity, { passive: true });
      }
      window.addEventListener("storage", onStorage);
      document.addEventListener("visibilitychange", onVisibility);
    });

    return () => {
      active = false;
      window.clearTimeout(timeoutId);
      for (const event of ACTIVITY_EVENTS) {
        window.removeEventListener(event, markActivity);
      }
      window.removeEventListener("storage", onStorage);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  return null;
}
