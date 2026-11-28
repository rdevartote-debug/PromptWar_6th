import "server-only";

import { NextResponse } from "next/server";
import type { ZodType } from "zod";
import { buildRateLimitResponse, checkRateLimit } from "./rate-limit";

const MAX_BODY_BYTES = 32_768;

/**
 * Checks Content-Type, guards body size, parses JSON, and validates with the
 * provided Zod schema. Returns `{ data }` on success or a ready-to-return
 * `NextResponse` (400 / 415) on failure.
 */
export async function validateJsonBody<T>(
  req: Request,
  schema: ZodType<T>,
  invalidPayloadMessage = "Invalid request payload."
): Promise<{ data: T } | NextResponse> {
  const contentType = req.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) {
    return NextResponse.json(
      { error: "Content-Type must be application/json." },
      { status: 415 }
    );
  }

  const contentLength = req.headers.get("content-length");
  if (contentLength && Number(contentLength) > MAX_BODY_BYTES) {
    return NextResponse.json(
      { error: "Request body too large." },
      { status: 400 }
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await req.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400 }
    );
  }

  const parsed = schema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: invalidPayloadMessage },
      { status: 400 }
    );
  }

  return { data: parsed.data };
}

/**
 * Checks the per-IP rate limit for the given namespace. Returns `{ allowed: true }`
 * if the request is within budget, or a ready-to-return `NextResponse` (429) if not.
 */
export function withRateLimit(
  req: Request,
  namespace: string
): { allowed: true } | NextResponse {
  const result = checkRateLimit(req, { namespace });
  if (result.allowed) return { allowed: true };
  return buildRateLimitResponse(result) as NextResponse;
}

/**
 * Returns a typed NextResponse with `Cache-Control: no-store` by default.
 * Pass `cacheControl` to override (e.g., for HIT headers on cached data).
 */
export function jsonResponse<T>(
  data: T,
  opts?: {
    status?: number;
    cacheControl?: string;
    headers?: Record<string, string>;
  }
): NextResponse {
  const res = NextResponse.json(data, { status: opts?.status ?? 200 });
  res.headers.set("Cache-Control", opts?.cacheControl ?? "no-store");
  if (opts?.headers) {
    for (const [k, v] of Object.entries(opts.headers)) {
      res.headers.set(k, v);
    }
  }
  return res;
}
