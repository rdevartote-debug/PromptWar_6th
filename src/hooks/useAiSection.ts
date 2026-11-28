"use client";

import { useCallback, useEffect, useRef, useState } from "react";

function isAbortError(err: unknown): boolean {
  return err instanceof DOMException && err.name === "AbortError";
}

/**
 * Generic data-fetching hook for AI-powered view sections (Daily Routine,
 * Indoor Air Lab). Integrates with a caller-provided context cache, aborts
 * in-flight requests on unmount or dependency change, and exposes manual
 * regeneration.
 */
export function useAiSection<T>(opts: {
  cachedData: T | null;
  cacheKey: string;
  fetcher: (signal: AbortSignal) => Promise<T>;
  onSuccess: (cacheKey: string, data: T) => void;
  errorFallbackMessage: string;
}): {
  data: T | null;
  isLoading: boolean;
  errorMessage: string | null;
  handleRegenerate: () => Promise<void>;
} {
  const { cachedData, cacheKey, fetcher, onSuccess, errorFallbackMessage } =
    opts;

  const [isLoading, setIsLoading] = useState<boolean>(() => !cachedData);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const activeAbortRef = useRef<AbortController | null>(null);

  const handleRegenerate = useCallback(async () => {
    activeAbortRef.current?.abort();
    const controller = new AbortController();
    activeAbortRef.current = controller;

    setIsLoading(true);
    setErrorMessage(null);
    try {
      const result = await fetcher(controller.signal);
      if (controller.signal.aborted) return;
      onSuccess(cacheKey, result);
    } catch (err) {
      if (isAbortError(err)) return;
      setErrorMessage(errorFallbackMessage);
    } finally {
      if (!controller.signal.aborted) {
        setIsLoading(false);
      }
    }
  }, [cacheKey, errorFallbackMessage, fetcher, onSuccess]);

  useEffect(() => {
    if (cachedData) {
      return;
    }

    const controller = new AbortController();
    activeAbortRef.current = controller;

    const timer = window.setTimeout(() => {
      if (controller.signal.aborted) return;
      setIsLoading(true);
      setErrorMessage(null);
      fetcher(controller.signal)
        .then((result) => {
          if (controller.signal.aborted) return;
          onSuccess(cacheKey, result);
        })
        .catch((err) => {
          if (isAbortError(err)) return;
          setErrorMessage(errorFallbackMessage);
        })
        .finally(() => {
          if (!controller.signal.aborted) {
            setIsLoading(false);
          }
        });
    }, 0);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [cachedData, cacheKey, errorFallbackMessage, fetcher, onSuccess]);

  return {
    data: cachedData,
    isLoading,
    errorMessage,
    handleRegenerate,
  };
}
