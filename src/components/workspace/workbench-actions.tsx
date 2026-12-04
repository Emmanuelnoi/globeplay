"use client";

import { useCallback, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/cn";

/** Keeps the current task's original controls outside the dock's scroll area.
 * Submit buttons must retain an explicit `form` association when portaled.
 */
export function WorkbenchActions({
  children,
  className,
  label = "Task actions",
}: {
  children: ReactNode;
  className?: string;
  label?: string;
}) {
  const [host, setHost] = useState<HTMLDivElement | null>(null);
  const attach = useCallback((anchor: HTMLSpanElement | null) => {
    const dock = anchor?.closest(".compact-workbench");
    if (!dock) return;
    const footer = document.createElement("div");
    footer.className = "workbench-action-host";
    const disclosures: HTMLDetailsElement[] = [];
    for (
      let parent = anchor?.parentElement;
      parent;
      parent = parent.parentElement
    ) {
      if (parent instanceof HTMLDetailsElement) disclosures.push(parent);
      if (parent === dock) break;
    }
    const syncVisibility = () => {
      footer.hidden = disclosures.some((details) => !details.open);
    };
    syncVisibility();
    disclosures.forEach((details) =>
      details.addEventListener("toggle", syncVisibility),
    );
    dock.append(footer);
    setHost(footer);
    return () => {
      disclosures.forEach((details) =>
        details.removeEventListener("toggle", syncVisibility),
      );
      footer.remove();
    };
  }, []);
  const actions = (
    <div
      className={cn("workbench-actions", className)}
      role="group"
      aria-label={label}
    >
      {children}
    </div>
  );
  return (
    <>
      <span ref={attach} hidden />
      {host ? createPortal(actions, host) : actions}
    </>
  );
}
