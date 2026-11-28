import "server-only";

import { GoogleGenAI } from "@google/genai";
import type { GenerateContentResponse } from "@google/genai";
import {
  GEMINI_MODEL_CANDIDATES,
  GEMINI_PER_MODEL_TIMEOUT_MS,
  GEMINI_PRIMARY_MODEL,
} from "./constants";

export const GEMINI_MODEL = GEMINI_PRIMARY_MODEL;

const permanentlyUnavailableModels = new Set<string>();
let preferredWorkingModel: string | null = null;

function getHttpStatusCode(error: unknown): number | undefined {
  if (
    typeof error === "object" &&
    error !== null &&
    "status" in error &&
    typeof error.status === "number"
  ) {
    return error.status;
  }
  return undefined;
}

function getOrderedCandidates(): string[] {
  const base = GEMINI_MODEL_CANDIDATES.filter(
    (m) => !permanentlyUnavailableModels.has(m)
  );
  if (preferredWorkingModel && base.some((m) => m === preferredWorkingModel)) {
    return [
      preferredWorkingModel,
      ...base.filter((m) => m !== preferredWorkingModel),
    ];
  }
  return [...base];
}

/**
 * Returns true if a non-placeholder GEMINI_API_KEY is configured in the server environment.
 */
export function isGeminiConfigured(): boolean {
  const key = process.env.GEMINI_API_KEY?.trim();
  return Boolean(key && key !== "your_key_here");
}

/**
 * Instantiates a server-only GoogleGenAI client. Throws if invoked in a browser bundle.
 */
export function getGeminiClient(): GoogleGenAI | null {
  if (typeof window !== "undefined") {
    throw new Error("getGeminiClient must only be called on the server.");
  }
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === "your_key_here") {
    return null;
  }
  return new GoogleGenAI({ apiKey });
}

/**
 * Generates text or structured JSON via Gemini with per-model timeouts and automatic
 * fallback across candidate Flash models when a model returns 404/503/timeout.
 */
export async function generateWithModelFallback(options: {
  contents: string;
  systemInstruction: string;
  responseMimeType?: string;
  temperature?: number;
}): Promise<{ text: string; model: string } | null> {
  const client = getGeminiClient();
  if (!client) return null;

  const candidates = getOrderedCandidates();
  let lastError: unknown;

  for (const model of candidates) {
    try {
      const response = await Promise.race([
        client.models.generateContent({
          model,
          contents: options.contents,
          config: {
            systemInstruction: options.systemInstruction,
            ...(options.responseMimeType
              ? { responseMimeType: options.responseMimeType }
              : {}),
            ...(options.temperature !== undefined
              ? { temperature: options.temperature }
              : {}),
          },
        }),
        new Promise<never>((_, reject) =>
          setTimeout(
            () => reject(new Error(`Model ${model} timed out`)),
            GEMINI_PER_MODEL_TIMEOUT_MS
          )
        ),
      ]);

      const text = response.text?.trim();
      if (text) {
        preferredWorkingModel = model;
        return { text, model };
      }
    } catch (error) {
      lastError = error;
      if (getHttpStatusCode(error) === 404) {
        permanentlyUnavailableModels.add(model);
      }
    }
  }

  console.error("Gemini generation error across candidate models:", lastError);
  return null;
}

/**
 * Opens a streaming Gemini generation response with per-model timeouts and
 * automatic candidate model fallback.
 */
export async function generateStreamWithModelFallback(options: {
  contents:
    | string
    | Array<{ role: "user" | "model"; parts: Array<{ text: string }> }>;
  systemInstruction: string;
  temperature?: number;
}): Promise<{
  stream: AsyncGenerator<GenerateContentResponse>;
  firstChunk: GenerateContentResponse | null;
  model: string;
} | null> {
  const client = getGeminiClient();
  if (!client) return null;

  const candidates = getOrderedCandidates();
  let lastError: unknown;

  for (const model of candidates) {
    try {
      const stream = await Promise.race([
        client.models.generateContentStream({
          model,
          contents: options.contents,
          config: {
            systemInstruction: options.systemInstruction,
            ...(options.temperature !== undefined
              ? { temperature: options.temperature }
              : {}),
          },
        }),
        new Promise<never>((_, reject) =>
          setTimeout(
            () => reject(new Error(`Stream ${model} timed out`)),
            GEMINI_PER_MODEL_TIMEOUT_MS
          )
        ),
      ]);

      const first = await Promise.race([
        stream.next(),
        new Promise<never>((_, reject) =>
          setTimeout(
            () => reject(new Error(`First chunk ${model} timed out`)),
            GEMINI_PER_MODEL_TIMEOUT_MS
          )
        ),
      ]);

      preferredWorkingModel = model;
      return {
        stream,
        firstChunk: first.done ? null : first.value,
        model,
      };
    } catch (error) {
      lastError = error;
      if (getHttpStatusCode(error) === 404) {
        permanentlyUnavailableModels.add(model);
      }
    }
  }

  console.error("Gemini stream error across candidate models:", lastError);
  return null;
}
