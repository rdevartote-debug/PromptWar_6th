import { GoogleGenAI } from "@google/genai";
import type { GenerateContentResponse } from "@google/genai";

export const GEMINI_MODEL = "gemini-2.5-flash";
export const GEMINI_MODEL_CANDIDATES = [
  GEMINI_MODEL,
  "gemini-3.8-flash",
  "gemini-3.5-flash-lite",
  "gemini-3.1-flash-lite",
  "gemini-3.5-flash",
] as const;

const PER_MODEL_TIMEOUT_MS = 12000;
const permanentlyUnavailableModels = new Set<string>();
let preferredWorkingModel: string | null = null;

export function isGeminiConfigured(): boolean {
  const key = process.env.GEMINI_API_KEY?.trim();
  return Boolean(key && key !== "your_key_here");
}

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

function getOrderedCandidates(): string[] {
  const base = GEMINI_MODEL_CANDIDATES.filter(
    (m) => !permanentlyUnavailableModels.has(m)
  );
  if (
    preferredWorkingModel &&
    base.includes(
      preferredWorkingModel as (typeof GEMINI_MODEL_CANDIDATES)[number]
    )
  ) {
    return [
      preferredWorkingModel,
      ...base.filter((m) => m !== preferredWorkingModel),
    ];
  }
  return [...base];
}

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
            PER_MODEL_TIMEOUT_MS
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
      const errObj = error as { status?: number };
      if (errObj?.status === 404) {
        permanentlyUnavailableModels.add(model);
      }
    }
  }

  console.error("Gemini generation error across candidate models:", lastError);
  return null;
}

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
            PER_MODEL_TIMEOUT_MS
          )
        ),
      ]);

      const first = await Promise.race([
        stream.next(),
        new Promise<never>((_, reject) =>
          setTimeout(
            () => reject(new Error(`First chunk ${model} timed out`)),
            PER_MODEL_TIMEOUT_MS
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
      const errObj = error as { status?: number };
      if (errObj?.status === 404) {
        permanentlyUnavailableModels.add(model);
      }
    }
  }

  console.error("Gemini stream error across candidate models:", lastError);
  return null;
}
