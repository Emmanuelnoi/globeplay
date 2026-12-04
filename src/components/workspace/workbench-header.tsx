"use client";

import type { ReactNode } from "react";
import { ChevronDown, ChevronUp, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/cn";

interface WorkbenchHeaderProps {
  icon: LucideIcon;
  title: string;
  collapsed: boolean;
  onToggle: () => void;
  detailsId: string;
  status?: ReactNode;
  actions?: ReactNode;
  disabled?: boolean;
  className?: string;
}

/** Shared frame only: task state and preference persistence stay in each mode. */
export function WorkbenchHeader({
  icon,
  title,
  collapsed,
  onToggle,
  detailsId,
  status,
  actions,
  disabled,
  className,
}: WorkbenchHeaderProps) {
  return (
    <div className={cn("learning-dock-header workbench-header", className)}>
      <div className="learning-dock-title workbench-title-row">
        <Icon icon={icon} size={20} />
        <h2 id="workbench-title">{title}</h2>
      </div>
      {status ? (
        <span className="workbench-header-status">{status}</span>
      ) : null}
      {actions ? (
        <div className="workbench-header-actions">{actions}</div>
      ) : null}
      <Button
        type="button"
        size="icon"
        variant="ghost"
        className="workbench-toggle"
        disabled={disabled}
        aria-expanded={!collapsed}
        aria-controls={detailsId}
        aria-label={`${collapsed ? "Expand" : "Collapse"} ${title} workbench`}
        onClick={onToggle}
      >
        <Icon icon={collapsed ? ChevronUp : ChevronDown} size={18} />
      </Button>
    </div>
  );
}
