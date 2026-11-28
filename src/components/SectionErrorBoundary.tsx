"use client";

import React from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";

interface SectionErrorBoundaryProps {
  children: React.ReactNode;
  title?: string;
  fallback?: React.ReactNode;
}

interface SectionErrorBoundaryState {
  hasError: boolean;
}

/**
 * React Error Boundary for isolating failures in AI panels and chart cards
 * without crashing the surrounding VayuGuard dashboard.
 */
export class SectionErrorBoundary extends React.Component<
  SectionErrorBoundaryProps,
  SectionErrorBoundaryState
> {
  constructor(props: SectionErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): SectionErrorBoundaryState {
    return { hasError: true };
  }

  override componentDidCatch(error: Error): void {
    console.error("SectionErrorBoundary caught error:", error);
  }

  private handleReset = (): void => {
    this.setState({ hasError: false });
  };

  override render(): React.ReactNode {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      return (
        <div className="rounded-2xl border border-rose-200 bg-rose-50/70 p-5 text-center">
          <div className="mx-auto mb-2 flex h-9 w-9 items-center justify-center rounded-full bg-rose-100 text-rose-700">
            <AlertTriangle className="h-4 w-4" aria-hidden="true" />
          </div>
          <p className="text-xs font-semibold text-rose-950">
            {this.props.title ?? "This section encountered a display error."}
          </p>
          <button
            type="button"
            onClick={this.handleReset}
            className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-xs font-medium text-rose-900 hover:bg-rose-50 cursor-pointer"
          >
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
            <span>Reload section</span>
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
