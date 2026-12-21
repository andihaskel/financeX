import { describe, expect, it } from "vitest";

import {
  IDLE_TIMEOUT_MS,
  isIdleExpired,
  parseLastActivity,
} from "@/lib/auth/idle";

describe("parseLastActivity", () => {
  it("reads a millisecond timestamp", () => {
    expect(parseLastActivity("1710000000000")).toBe(1710000000000);
  });

  it("rejects missing or invalid values", () => {
    expect(parseLastActivity(undefined)).toBeNull();
    expect(parseLastActivity("")).toBeNull();
    expect(parseLastActivity("nope")).toBeNull();
    expect(parseLastActivity("0")).toBeNull();
  });
});

describe("isIdleExpired", () => {
  const now = 1_710_000_000_000;

  it("keeps a session active inside the idle window", () => {
    expect(isIdleExpired(now - IDLE_TIMEOUT_MS + 1, now)).toBe(false);
  });

  it("expires a session after one hour of inactivity", () => {
    expect(isIdleExpired(now - IDLE_TIMEOUT_MS, now)).toBe(true);
    expect(isIdleExpired(now - IDLE_TIMEOUT_MS - 1, now)).toBe(true);
  });

  it("does not expire a session that has no activity stamp yet", () => {
    expect(isIdleExpired(null, now)).toBe(false);
  });
});
