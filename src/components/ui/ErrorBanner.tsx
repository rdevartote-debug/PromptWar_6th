"use client";

interface ErrorBannerProps {
  message: string | null;
}

/**
 * Standardized inline error alert banner.
 */
export function ErrorBanner({ message }: ErrorBannerProps) {
  if (!message) return null;
  return (
    <div
      role="alert"
      className="rounded-xl border border-rose-200 bg-rose-50 px-5 py-4 text-xs text-rose-900"
    >
      {message}
    </div>
  );
}
