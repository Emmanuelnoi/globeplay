import type { Metadata } from "next";

import { LegalPlaceholder } from "@/components/legal/legal-placeholder";

export const metadata: Metadata = {
  title: "Accessibility",
  robots: { index: false, follow: false },
};

export default function AccessibilityPage() {
  return (
    <LegalPlaceholder
      eyebrow="Policy draft / Accessibility"
      title="The globe is not the only path."
      summary="GlobePlay is targeting WCAG 2.2 AA with keyboard, screen-reader, reduced-motion, high-contrast, and non-canvas paths for all core learning flows."
    />
  );
}
