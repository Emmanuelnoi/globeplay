import type { LucideIcon } from "lucide-react";
import { Binoculars, Gamepad2, Medal, Route } from "lucide-react";
import { COUNTRY_CATALOG } from "@/lib/countries/country-catalog";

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
    status: "Select countries on the globe or search by name.",
    icon: Binoculars,
    metric: String(COUNTRY_CATALOG.length),
    metricLabel: "country and territory profiles",
  },
  quiz: {
    eyebrow: "Field 02 / Prepared",
    title: "Quiz Arcade",
    description:
      "Practice capitals, flags, facts, and country locations with immediate explanations and review.",
    action: "Preview quiz modes",
    status: "Choose a quiz format and difficulty.",
    icon: Gamepad2,
    metric: "04",
    metricLabel: "quiz formats",
  },
  expeditions: {
    eyebrow: "Field 03 / Charted",
    title: "World Expeditions",
    description:
      "Follow curated routes through places, stories, comparisons, and short interactive challenges.",
    action: "View expedition map",
    status: "Choose a journey to explore its stops.",
    icon: Route,
    metric: "05",
    metricLabel: "curated routes",
  },
  rankings: {
    eyebrow: "Field 04 / Calibrating",
    title: "Rankings",
    description:
      "Read accepted server-issued results by mode and UTC period. Local practice remains separate.",
    action: "View ranking periods",
    status: "Read daily, weekly, monthly, and all-time results when available.",
    icon: Medal,
    metric: "04",
    metricLabel: "ranking periods",
  },
};
