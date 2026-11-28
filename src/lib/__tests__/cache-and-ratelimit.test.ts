import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BoundedTtlCache } from "@/lib/cache";
import { checkRateLimit } from "@/lib/rate-limit";

describe("BoundedTtlCache (LRU & TTL)", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-15T10:00:00Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("returns hits before TTL expires and misses after expiration", () => {
    const cache = new BoundedTtlCache<string>(10_000, 5);
    cache.set("delhi", "AQI 448");
    expect(cache.get("delhi")).toBe("AQI 448");

    vi.advanceTimersByTime(9_999);
    expect(cache.get("delhi")).toBe("AQI 448");

    vi.advanceTimersByTime(2);
    expect(cache.get("delhi")).toBeUndefined();
    expect(cache.size).toBe(0);
  });

  it("evicts the least-recently-used entry when max capacity is exceeded", () => {
    const cache = new BoundedTtlCache<number>(60_000, 3);
    cache.set("a", 1);
    cache.set("b", 2);
    cache.set("c", 3);

    // Touch "a" so "b" becomes least recently used
    expect(cache.get("a")).toBe(1);

    cache.set("d", 4);
    expect(cache.size).toBe(3);
    expect(cache.get("b")).toBeUndefined();
    expect(cache.get("a")).toBe(1);
    expect(cache.get("c")).toBe(3);
    expect(cache.get("d")).toBe(4);
  });
});

describe("Sliding-window rate limiter", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-15T10:00:00Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("allows requests up to the threshold, blocks overflow with Retry-After, and recovers after window", () => {
    const makeReq = (ip: string) =>
      new Request("http://localhost/api/ai/routine", {
        method: "POST",
        headers: { "x-forwarded-for": ip },
      });

    const ns = "test-bucket-alpha";
    const opts = { limit: 3, windowMs: 60_000, namespace: ns };

    expect(checkRateLimit(makeReq("203.0.113.10"), opts)).toMatchObject({
      allowed: true,
      remaining: 2,
    });
    expect(checkRateLimit(makeReq("203.0.113.10"), opts)).toMatchObject({
      allowed: true,
      remaining: 1,
    });
    expect(checkRateLimit(makeReq("203.0.113.10"), opts)).toMatchObject({
      allowed: true,
      remaining: 0,
    });

    const blocked = checkRateLimit(makeReq("203.0.113.10"), opts);
    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);
    expect(blocked.retryAfterSeconds).toBe(60);

    // Different IP stays isolated
    expect(checkRateLimit(makeReq("203.0.113.11"), opts).allowed).toBe(true);

    // Advance past 60s window
    vi.advanceTimersByTime(60_001);
    const recovered = checkRateLimit(makeReq("203.0.113.10"), opts);
    expect(recovered.allowed).toBe(true);
    expect(recovered.remaining).toBe(2);
  });
});
