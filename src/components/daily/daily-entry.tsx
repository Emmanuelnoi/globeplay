"use client";

import { CalendarDays } from "lucide-react";
import { Icon } from "@/components/ui/icon";
import { Button } from "@/components/ui/button";

/** Tiny entry only; the dated runner and content remain lazy. */
export function DailyEntry({ compact = false }: { compact?: boolean }) {
  return (
    <Button
      variant="ghost"
      className="daily-entry-button"
      aria-label="Try Daily World Challenge"
      onClick={() =>
        window.dispatchEvent(new CustomEvent("globeplay:open-daily"))
      }
    >
      <Icon icon={CalendarDays} size={16} />
      {compact ? "Daily challenge" : "Try Daily World Challenge"}
    </Button>
  );
}
