import type { Metadata } from "next";

import { LegalPlaceholder } from "@/components/legal/legal-placeholder";

export const metadata: Metadata = {
  title: "Terms",
  robots: { index: false, follow: false },
};

export default function TermsPage() {
  return (
    <LegalPlaceholder
      eyebrow="Policy draft / Terms"
      title="Clear rules for learning and play."
      summary="The final terms will cover accounts, saved progress, sourced geography content, rankings, expedition content, and acceptable use without overstating the current product."
    />
  );
}
