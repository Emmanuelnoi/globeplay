import type { Metadata } from "next";

import { LegalPlaceholder } from "@/components/legal/legal-placeholder";

export const metadata: Metadata = {
  title: "Privacy",
  robots: { index: false, follow: false },
};

export default function PrivacyPage() {
  return (
    <LegalPlaceholder
      eyebrow="Policy draft / Privacy"
      title="Privacy, in plain language."
      summary="GlobePlay is designed to work locally before an account is required. This page will document exactly which progress stays on your device, which data you choose to sync, and how optional analytics are handled."
    />
  );
}
