import "server-only";

import { createHash } from "node:crypto";
import type {
  AirQualityScenario,
  AqiSeverity,
  DailyRoutinePlan,
  IaqHacksResponse,
} from "./types";

export const OPEN_METEO_CACHE_TTL_MS = 10 * 60 * 1000;
export const GEMINI_JSON_CACHE_TTL_MS = 15 * 60 * 1000;
export const DEFAULT_CACHE_MAX_ENTRIES = 200;

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

export interface CachedGeocodeResult {
  lat: number;
  lon: number;
  locationName: string;
  regionLabel: string;
}

/**
 * Lightweight bounded in-memory LRU/TTL cache backed by Map insertion order.
 * Evicts the least-recently-used key whenever maxEntries (default 200) is reached.
 */
export class BoundedTtlCache<T> {
  private readonly store = new Map<string, CacheEntry<T>>();
  private readonly maxEntries: number;
  private readonly defaultTtlMs: number;

  constructor(
    defaultTtlMs: number,
    maxEntries = DEFAULT_CACHE_MAX_ENTRIES
  ) {
    this.defaultTtlMs = defaultTtlMs;
    this.maxEntries = maxEntries;
  }

  /** Returns a non-expired cached value and refreshes its LRU position, or undefined. */
  get(key: string): T | undefined {
    const entry = this.store.get(key);
    if (!entry) return undefined;

    if (Date.now() > entry.expiresAt) {
      this.store.delete(key);
      return undefined;
    }

    this.store.delete(key);
    this.store.set(key, entry);
    return entry.value;
  }

  /** Stores a value with an optional TTL override, evicting the oldest entry if full. */
  set(key: string, value: T, ttlMs = this.defaultTtlMs): void {
    if (this.store.has(key)) {
      this.store.delete(key);
    }

    while (this.store.size >= this.maxEntries) {
      const oldestKey = this.store.keys().next().value;
      if (oldestKey === undefined) break;
      this.store.delete(oldestKey);
    }

    this.store.set(key, {
      value,
      expiresAt: Date.now() + ttlMs,
    });
  }

  /** Removes a single key from the cache. */
  delete(key: string): void {
    this.store.delete(key);
  }

  /** Returns the current number of stored keys (including lazy-expired entries). */
  get size(): number {
    return this.store.size;
  }
}

interface GlobalCaches {
  __vayuGuardGeocodeCache?: BoundedTtlCache<CachedGeocodeResult>;
  __vayuGuardAqiCache?: BoundedTtlCache<AirQualityScenario>;
  __vayuGuardRoutineCache?: BoundedTtlCache<DailyRoutinePlan>;
  __vayuGuardIaqCache?: BoundedTtlCache<IaqHacksResponse>;
}

const globalCacheHost = globalThis as typeof globalThis & GlobalCaches;

export const geocodeCache =
  globalCacheHost.__vayuGuardGeocodeCache ??
  new BoundedTtlCache<CachedGeocodeResult>(
    OPEN_METEO_CACHE_TTL_MS,
    DEFAULT_CACHE_MAX_ENTRIES
  );

export const aqiScenarioCache =
  globalCacheHost.__vayuGuardAqiCache ??
  new BoundedTtlCache<AirQualityScenario>(
    OPEN_METEO_CACHE_TTL_MS,
    DEFAULT_CACHE_MAX_ENTRIES
  );

export const geminiRoutineCache =
  globalCacheHost.__vayuGuardRoutineCache ??
  new BoundedTtlCache<DailyRoutinePlan>(
    GEMINI_JSON_CACHE_TTL_MS,
    DEFAULT_CACHE_MAX_ENTRIES
  );

export const geminiIaqCache =
  globalCacheHost.__vayuGuardIaqCache ??
  new BoundedTtlCache<IaqHacksResponse>(
    GEMINI_JSON_CACHE_TTL_MS,
    DEFAULT_CACHE_MAX_ENTRIES
  );

globalCacheHost.__vayuGuardGeocodeCache = geocodeCache;
globalCacheHost.__vayuGuardAqiCache = aqiScenarioCache;
globalCacheHost.__vayuGuardRoutineCache = geminiRoutineCache;
globalCacheHost.__vayuGuardIaqCache = geminiIaqCache;

/**
 * Computes a deterministic SHA-256 hex digest for structured cache keys such as
 * `{ city, aqiTier, familyProfile }`.
 */
export function buildAiCacheKey(input: {
  namespace: "routine" | "iaq";
  city: string;
  aqiTier: AqiSeverity;
  familyProfile: Record<string, unknown>;
}): string {
  const normalized = {
    namespace: input.namespace,
    city: input.city.trim().toLowerCase(),
    aqiTier: input.aqiTier,
    familyProfile: Object.fromEntries(
      Object.entries(input.familyProfile)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([k, v]) => [k, Array.isArray(v) ? [...v].sort() : v])
    ),
  };

  return createHash("sha256").update(JSON.stringify(normalized)).digest("hex");
}
