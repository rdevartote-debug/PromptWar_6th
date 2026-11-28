import "server-only";

import type { ZodType } from "zod";
import type { BoundedTtlCache } from "./cache";
import { generateWithModelFallback, isGeminiConfigured } from "./gemini";

/** Strips markdown code fences that Gemini sometimes prepends. */
function stripMarkdownFences(raw: string): string {
  return raw
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
}

/**
 * Single reusable utility that handles the Gemini structured-JSON generation
 * pipeline: optional cache lookup → Gemini call → JSON clean → Zod validation →
 * optional cache store → deterministic fallback on any failure.
 */
export async function generateStructuredAI<TOutput, TResult>(opts: {
  cacheKey?: string;
  prompt: string;
  systemInstruction: string;
  outputSchema: ZodType<TOutput>;
  fallback: TResult;
  temperature?: number;
  cacheStore?: BoundedTtlCache<TResult>;
  mapResult: (parsed: TOutput, model: string) => TResult;
}): Promise<{ result: TResult; cacheHit: boolean }> {
  const {
    cacheKey,
    prompt,
    systemInstruction,
    outputSchema,
    fallback,
    temperature = 0.35,
    cacheStore,
    mapResult,
  } = opts;

  if (cacheKey && cacheStore) {
    const cached = cacheStore.get(cacheKey);
    if (cached) {
      return { result: cached, cacheHit: true };
    }
  }

  if (!isGeminiConfigured()) {
    return { result: fallback, cacheHit: false };
  }

  const aiResult = await generateWithModelFallback({
    contents: prompt,
    systemInstruction,
    responseMimeType: "application/json",
    temperature,
  });

  if (!aiResult) {
    return { result: fallback, cacheHit: false };
  }

  try {
    const cleaned = stripMarkdownFences(aiResult.text);
    const parsedJson: unknown = JSON.parse(cleaned);
    const validated = outputSchema.safeParse(parsedJson);

    if (!validated.success) {
      return { result: fallback, cacheHit: false };
    }

    const finalResult = mapResult(validated.data, aiResult.model);
    if (cacheKey && cacheStore) {
      cacheStore.set(cacheKey, finalResult);
    }
    return { result: finalResult, cacheHit: false };
  } catch (err) {
    console.error("generateStructuredAI: JSON parse/validate error:", err);
    return { result: fallback, cacheHit: false };
  }
}
