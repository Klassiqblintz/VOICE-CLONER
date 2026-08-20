"use client";

import React from "react";
import { useEffect, useState, useSyncExternalStore } from "react";
import { AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
  errorInfo: React.ErrorInfo | null;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode; fallback?: React.ReactNode; name?: string },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode; fallback?: React.ReactNode; name?: string }) {
    super(props);
    this.state = { hasError: false, error: null, errorInfo: null };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    this.setState({ error, errorInfo });
    console.error(`[ErrorBoundary] ${this.props.name || "Component"} caught error:`, error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }
      return (
        <div className="glass-card rounded-2xl p-6 text-center">
          <div className="mx-auto h-12 w-12 rounded-full bg-destructive/10 flex items-center justify-center mb-4">
            <AlertCircle className="h-6 w-6 text-destructive" />
          </div>
          <h3 className="text-lg font-semibold text-foreground mb-2">Something went wrong</h3>
          <p className="text-sm text-muted-foreground mb-4">
            {this.state.error?.message || "An unexpected error occurred"}
          </p>
          <div className="flex flex-col sm:flex-row gap-2 justify-center">
            <Button onClick={() => window.location.reload()} variant="default">
              Reload Page
            </Button>
            <Button variant="outline" onClick={() => window.history.back()}>
              Go Back
            </Button>
          </div>
          {process.env.NODE_ENV === "development" && this.state.error && (
            <details className="mt-4 text-left text-xs text-muted-foreground">
              <summary className="cursor-pointer mb-2">Error Details</summary>
              <pre className="whitespace-pre-wrap bg-muted p-2 rounded">{this.state.error?.stack}</pre>
            </details>
          )}
        </div>
      );
    }

    return this.props.children;
  }
}

export function HydrationErrorBoundary({ children, fallback }: { children: React.ReactNode; fallback?: React.ReactNode }) {
  const hydrated = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );
  const [hydrationError, setHydrationError] = useState<Error | null>(null);

  useEffect(() => {
    const handleError = (event: ErrorEvent) => {
      if (event.message.includes("hydrat") || event.message.includes("Hydration")) {
        setHydrationError(new Error(event.message));
      }
    };
    window.addEventListener("error", handleError);
    return () => window.removeEventListener("error", handleError);
  }, []);

  if (!hydrated) {
    return <>{children}</>;
  }

  if (hydrationError) {
    console.error("[HydrationError] Hydration failed:", hydrationError);
    if (fallback) return fallback;
    return (
      <div className="glass-card rounded-2xl p-6 text-center">
        <h3 className="text-lg font-semibold text-foreground mb-2">Hydration Error</h3>
        <p className="text-sm text-muted-foreground mb-4">
          The page failed to hydrate. This is usually a temporary issue.
        </p>
        <Button onClick={() => window.location.reload()}>Reload Page</Button>
      </div>
    );
  }

  return <>{children}</>;
}

export function WASMErrorBoundary({ children, name }: { children: React.ReactNode; name?: string }) {
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    const handleUnhandledRejection = (event: PromiseRejectionEvent) => {
      if (event.reason?.message?.includes?.("WASM") || event.reason?.message?.includes?.("WebAssembly") || event.reason?.message?.includes?.("wasm")) {
        setError(event.reason instanceof Error ? event.reason : new Error(String(event.reason)));
      }
    };
    window.addEventListener("unhandledrejection", handleUnhandledRejection);
    return () => window.removeEventListener("unhandledrejection", handleUnhandledRejection);
  }, []);

  const handleReset = () => {
    setError(null);
    window.location.reload();
  };

  if (error) {
    return (
      <div className="glass-card rounded-2xl p-6 text-center">
        <div className="mx-auto h-12 w-12 rounded-full bg-destructive/10 flex items-center justify-center mb-4">
          <AlertCircle className="h-6 w-6 text-destructive" />
        </div>
        <h3 className="text-lg font-semibold text-foreground mb-2">{name || "WASM Module"} Failed to Load</h3>
        <p className="text-sm text-muted-foreground mb-4">
          {error.message || "The WASM module failed to initialize. This may be due to browser compatibility, memory limits, or network issues."}
        </p>
        <div className="space-y-2">
          <p className="text-xs text-muted-foreground">
            Try: Refresh the page, use a desktop browser, or free up memory by closing other tabs.
          </p>
          <Button onClick={handleReset}>Reload Page</Button>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}