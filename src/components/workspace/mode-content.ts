import type { LucideIcon } from "lucide-react";
import { Binoculars, Gamepad2, Medal, Route } from "lucide-react";

import type { WorkspaceMode } from "@/stores/workspace-store";

export interface ModeContent {
  eyebrow: string;
  title: string;
  description: string;
  action: string;
  status: string;
  icon: LucideIcon;
  metric: string;
  metricLabel: string;
}

export const modeContent: Record<WorkspaceMode, ModeContent> = {
  explore: {
    eyebrow: "Field 01 / Open",
    title: "Explore & Compare",
    description:
      "Move across the world, inspect country signals, and build meaningful side-by-side comparisons.",
    action: "Search countries",
    status: "Country interaction arrives with the globe and domain layers.",
    icon: Binoculars,
    metric: "239",
    metricLabel: "country records staged",
  },
  quiz: {
    eyebrow: "Field 02 / Prepared",
    title: "Quiz Arcade",
    description:
      "Practice capitals, flags, facts, and country locations with immediate explanations and review.",
    action: "Preview quiz modes",
    status: "Four quiz modes are planned for Sprint 5.",
    icon: Gamepad2,
    metric: "04",
    metricLabel: "learning modes planned",
  },
  expeditions: {
    eyebrow: "Field 03 / Charted",
    title: "World Expeditions",
    description:
      "Follow curated routes through places, stories, comparisons, and short interactive challenges.",
    action: "View expedition map",
    status: "Five launch journeys are charted for Sprint 7.",
    icon: Route,
    metric: "05",
    metricLabel: "launch routes designed",
  },
  rankings: {
    eyebrow: "Field 04 / Calibrating",
    title: "Rankings",
    description:
      "Compare verified geography performance across daily, weekly, and all-time fields.",
    action: "View ranking periods",
    status: "Server-authoritative rankings arrive in Sprint 8.",
    icon: Medal,
    metric: "03",
    metricLabel: "ranking periods defined",
  },
};
