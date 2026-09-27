"use client";

import { useEffect } from "react";
import { AlertTriangle } from "lucide-react";

import { Button } from "@/components/ui/button";
import { captureProductError } from "@/lib/observability";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    captureProductError(error, { boundary: "workspace" });
  }, [error]);

  return (
    <main className="system-page">
      <section className="system-page__inner">
        <AlertTriangle aria-hidden="true" color="var(--danger)" size={28} />
        <p className="eyebrow">System / Recoverable error</p>
        <h1>The workspace lost its bearing.</h1>
        <p>
          Your progress is not changed. Try the operation again; if the problem
          continues, the error reference can be used for diagnosis.
        </p>
        {error.digest ? <p>Reference: {error.digest}</p> : null}
        <Button onClick={reset}>Try again</Button>
      </section>
    </main>
  );
}
