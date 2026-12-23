"use client";

import React from "react";
import { ErrorState } from "@/components/ui/States";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-6">
      <div className="max-w-md w-full">
        <ErrorState
          title="Something went wrong"
          description="We ran into an unexpected issue. Please try again or return to the dashboard."
          onRetry={reset}
        />
      </div>
    </div>
  );
}
