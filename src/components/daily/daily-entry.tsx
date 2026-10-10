"use client";

import { Button } from "@/components/ui/button";

/** Tiny entry only; the dated runner and content remain lazy. */
export function DailyEntry({ compact = false }: { compact?: boolean }) {
  return (
    <Button
      variant="ghost"
      onClick={() =>
        window.dispatchEvent(new CustomEvent("globeplay:open-daily"))
      }
    >
      {compact ? "Daily challenge" : "Try Daily World Challenge"}
    </Button>
  );
}
