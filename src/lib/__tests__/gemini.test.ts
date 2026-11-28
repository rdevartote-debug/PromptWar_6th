// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const generateContentMock = vi.fn();
const generateContentStreamMock = vi.fn();

vi.mock("@google/genai", () => ({
  GoogleGenAI: class MockGoogleGenAI {
    models = {
      generateContent: generateContentMock,
      generateContentStream: generateContentStreamMock,
    };
  },
}));

import {
  generateStreamWithModelFallback,
  generateWithModelFallback,
  getGeminiClient,
  isGeminiConfigured,
} from "@/lib/gemini";

describe("gemini.ts — configuration & model fallback", () => {
  const originalKey = process.env.GEMINI_API_KEY;

  beforeEach(() => {
    generateContentMock.mockReset();
    generateContentStreamMock.mockReset();
  });

  afterEach(() => {
    if (originalKey !== undefined) {
      process.env.GEMINI_API_KEY = originalKey;
    } else {
      delete process.env.GEMINI_API_KEY;
    }
  });

  it("detects unconfigured or placeholder GEMINI_API_KEY", () => {
    delete process.env.GEMINI_API_KEY;
    expect(isGeminiConfigured()).toBe(false);
    expect(getGeminiClient()).toBeNull();

    process.env.GEMINI_API_KEY = "your_key_here";
    expect(isGeminiConfigured()).toBe(false);
    expect(getGeminiClient()).toBeNull();

    process.env.GEMINI_API_KEY = "AIzaTestKey123";
    expect(isGeminiConfigured()).toBe(true);
    expect(getGeminiClient()).not.toBeNull();
  });

  it("falls back across candidate models on 404 and returns text on success", async () => {
    process.env.GEMINI_API_KEY = "AIzaTestKey123";
    generateContentMock
      .mockRejectedValueOnce({ status: 404 })
      .mockResolvedValueOnce({ text: "  Hello from fallback model  " });

    const res = await generateWithModelFallback({
      contents: "prompt",
      systemInstruction: "sys",
      responseMimeType: "application/json",
      temperature: 0.2,
    });

    expect(res).not.toBeNull();
    expect(res?.text).toBe("Hello from fallback model");
    expect(generateContentMock).toHaveBeenCalledTimes(2);
  });

  it("returns null when all candidate models fail", async () => {
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    process.env.GEMINI_API_KEY = "AIzaTestKey123";
    generateContentMock.mockRejectedValue(new Error("Service unavailable"));

    const res = await generateWithModelFallback({
      contents: "prompt",
      systemInstruction: "sys",
    });
    expect(res).toBeNull();
    errSpy.mockRestore();
  });

  it("streams response and falls back on stream failure", async () => {
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    process.env.GEMINI_API_KEY = "AIzaTestKey123";

    async function* mockChunks() {
      yield { text: "first" };
      yield { text: "second" };
    }

    generateContentStreamMock
      .mockRejectedValueOnce({ status: 503 })
      .mockResolvedValueOnce(mockChunks());

    const streamRes = await generateStreamWithModelFallback({
      contents: [{ role: "user", parts: [{ text: "hi" }] }],
      systemInstruction: "sys",
      temperature: 0.3,
    });

    expect(streamRes).not.toBeNull();
    expect(streamRes?.firstChunk?.text).toBe("first");

    generateContentStreamMock.mockRejectedValue(new Error("Stream down"));
    const failed = await generateStreamWithModelFallback({
      contents: "hi",
      systemInstruction: "sys",
    });
    expect(failed).toBeNull();
    errSpy.mockRestore();
  });
});
