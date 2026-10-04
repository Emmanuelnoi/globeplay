"use client";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { useAccount } from "./use-account";

const dismissalKey = "globeplay-account-prompts-v1";
type Prompt = "first-quiz" | "ten-countries" | "passport";
function dismissed(): Prompt[] {
  try {
    const raw: unknown = JSON.parse(
      window.localStorage.getItem(dismissalKey) ?? "[]",
    );
    return Array.isArray(raw)
      ? raw.filter((v): v is Prompt =>
          ["first-quiz", "ten-countries", "passport"].includes(v),
        )
      : [];
  } catch {
    return [];
  }
}
export function AccountPrompt({
  onOpenAccount,
  context = "milestone",
}: {
  onOpenAccount: () => void;
  context?: "milestone" | "passport";
}) {
  const account = useAccount();
  const [prompt, setPrompt] = useState<Prompt | null>(null);
  useEffect(() => {
    let disposed = false,
      revision = 0;
    const load = async () => {
      const current = ++revision;
      const hidden = dismissed();
      let next: Prompt | null =
        context === "passport" && !hidden.includes("passport")
          ? "passport"
          : null;
      if (context === "milestone") {
        try {
          const { readDevicePassport } =
            await import("@/lib/passport/device-passport");
          const progress = await readDevicePassport();
          next =
            progress.completedQuizzes > 0 && !hidden.includes("first-quiz")
              ? "first-quiz"
              : progress.countryCount >= 10 && !hidden.includes("ten-countries")
                ? "ten-countries"
                : null;
        } catch {
          /* Optional prompts must never obstruct local play. */
        }
      }
      if (!disposed && current === revision) setPrompt(next);
    };
    void load();
    const update = () => {
      void load();
    };
    window.addEventListener("globeplay:quiz-saved", update);
    window.addEventListener("globeplay:discovery-saved", update);
    return () => {
      disposed = true;
      revision++;
      window.removeEventListener("globeplay:quiz-saved", update);
      window.removeEventListener("globeplay:discovery-saved", update);
    };
  }, [context]);
  if (!prompt || account.status !== "ready" || account.user) return null;
  return (
    <aside className="account-prompt" aria-label="Optional account">
      <p>
        {prompt === "first-quiz"
          ? "Your first quiz is saved on this device."
          : prompt === "ten-countries"
            ? "You’ve explored ten countries on this device."
            : "Your Passport works without an account."}{" "}
        An optional account can keep your selected learning history across
        devices. Signing in does not upload it.
      </p>
      <Button
        variant="secondary"
        onClick={(event) => {
          event.currentTarget.focus({ preventScroll: true });
          onOpenAccount();
        }}
      >
        Explore account options
      </Button>
      <Button
        variant="ghost"
        onClick={() => {
          try {
            window.localStorage.setItem(
              dismissalKey,
              JSON.stringify([...new Set([...dismissed(), prompt])]),
            );
          } catch {
            /* Dismiss for this visit when persistence is unavailable. */
          }
          setPrompt(null);
        }}
      >
        Not now
      </Button>
    </aside>
  );
}
