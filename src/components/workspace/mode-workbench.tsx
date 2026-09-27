"use client";

import { ArrowUpRight, LockKeyhole } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import type { WorkspaceMode } from "@/stores/workspace-store";

import { modeContent } from "./mode-content";

interface ModeWorkbenchProps {
  mode: WorkspaceMode;
  onAction: (message: string) => void;
}

export function ModeWorkbench({ mode, onAction }: ModeWorkbenchProps) {
  const content = modeContent[mode];

  return (
    <section
      className="mode-workbench"
      aria-labelledby="workbench-title"
      data-mode={mode}
    >
      <div className="workbench-copy">
        <p className="eyebrow">{content.eyebrow}</p>
        <div className="workbench-title-row">
          <Icon icon={content.icon} size={22} />
          <h2 id="workbench-title">{content.title}</h2>
        </div>
        <p>{content.description}</p>
      </div>

      <div
        className="workbench-metric"
        aria-label={`${content.metric} ${content.metricLabel}`}
      >
        <strong>{content.metric}</strong>
        <span>{content.metricLabel}</span>
      </div>

      <div className="workbench-action">
        <p>
          <Icon icon={LockKeyhole} size={15} />
          {content.status}
        </p>
        <Button onClick={() => onAction(content.status)}>
          {content.action}
          <Icon icon={ArrowUpRight} size={15} />
        </Button>
      </div>
    </section>
  );
}
