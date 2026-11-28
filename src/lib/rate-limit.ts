import "server-only";

import { NextResponse } from "next/server";

export interface RateLimitOptions {
  /** Maximum requests allowed within the sliding window. */
  limit?: number;
  /** Sliding window duration in milliseconds. */
  windowMs?: number;
  /** Optional namespace prefix per endpoint or shared bucket. */
  namespace?: string;
}

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetAtMs: number;
  retryAfterSeconds: number;
}

const DEFAULT_LIMIT = 20;
const DEFAULT_WINDOW_MS = 60_000;
const MAX_TRACKED_KEYS = 5_000;

type SlidingWindowStore = Map<string, number[]>;

const globalForRateLimit = globalThis as typeof globalThis & {
  __vayuGuardRateLimitStore?: SlidingWindowStore;
};

const requestStore: SlidingWindowStore =
  globalForRateLimit.__vayuGuardRateLimitStore ?? new Map<string, number[]>();

if (!globalForRateLimit.__vayuGuardRateLimitStore) {
  globalForRateLimit.__vayuGuardRateLimitStore = requestStore;
}

/**
 * Extracts a normalized client identifier from incoming proxy or direct headers.
 */
export function getClientIp(request: Request): string {
  const forwardedFor = request.headers.get("x-forwarded-for");
  if (forwardedFor) {
    const firstIp = forwardedFor.split(",")[0]?.trim();
    if (firstIp) {
      return firstIp.slice(0, 64);
    }
  }

  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) {
    return realIp.slice(0, 64);
  }

  return "local-anonymous";
}

function pruneExpiredTimestamps(
  timestamps: number[],
  windowStartMs: number
): number[] {
  let firstValidIdx = 0;
  while (
    firstValidIdx < timestamps.length &&
    (timestamps[firstValidIdx] ?? 0) <= windowStartMs
  ) {
    firstValidIdx += 1;
  }
  return firstValidIdx === 0 ? timestamps : timestamps.slice(firstValidIdx);
}

function pruneStoreIfOversized(windowMs: number, nowMs: number): void {
  if (requestStore.size < MAX_TRACKED_KEYS) return;
  const cutoff = nowMs - windowMs;
  for (const [key, timestamps] of requestStore.entries()) {
    const active = pruneExpiredTimestamps(timestamps, cutoff);
    if (active.length === 0) {
      requestStore.delete(key);
    } else {
      requestStore.set(key, active);
    }
  }
}

/**
 * Checks and records an incoming request against a per-IP sliding window limit
 * (default: 20 requests per 60 seconds).
 */
export function checkRateLimit(
  request: Request,
  options: RateLimitOptions = {}
): RateLimitResult {
  const limit = options.limit ?? DEFAULT_LIMIT;
  const windowMs = options.windowMs ?? DEFAULT_WINDOW_MS;
  const namespace = options.namespace ?? "ai-api";
  const nowMs = Date.now();
  const windowStartMs = nowMs - windowMs;

  pruneStoreIfOversized(windowMs, nowMs);

  const clientIp = getClientIp(request);
  const bucketKey = `${namespace}:${clientIp}`;
  const existing = requestStore.get(bucketKey) ?? [];
  const active = pruneExpiredTimestamps(existing, windowStartMs);

  if (active.length >= limit) {
    const oldestActiveMs = active[0] ?? nowMs;
    const resetAtMs = oldestActiveMs + windowMs;
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((resetAtMs - nowMs) / 1000)
    );
    requestStore.set(bucketKey, active);
    return {
      allowed: false,
      limit,
      remaining: 0,
      resetAtMs,
      retryAfterSeconds,
    };
  }

  const updated = [...active, nowMs];
  requestStore.set(bucketKey, updated);

  const oldestMs = updated[0] ?? nowMs;
  return {
    allowed: true,
    limit,
    remaining: Math.max(0, limit - updated.length),
    resetAtMs: oldestMs + windowMs,
    retryAfterSeconds: 0,
  };
}

/**
 * Builds a standardized HTTP 429 JSON response with Retry-After and X-RateLimit-* headers.
 */
export function buildRateLimitResponse(result: RateLimitResult): Response {
  return NextResponse.json(
    {
      error: "Too many requests. Please wait a moment before trying again.",
    },
    {
      status: 429,
      headers: {
        "Retry-After": String(result.retryAfterSeconds),
        "X-RateLimit-Limit": String(result.limit),
        "X-RateLimit-Remaining": "0",
        "X-RateLimit-Reset": String(Math.ceil(result.resetAtMs / 1000)),
      },
    }
  );
}
