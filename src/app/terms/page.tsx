import type { Metadata } from "next";

import { LegalPlaceholder } from "@/components/legal/legal-placeholder";

export const metadata: Metadata = {
  title: "Terms",
  robots: { index: false, follow: false },
};

export default function TermsPage() {
  return (
    <LegalPlaceholder
      eyebrow="Current behavior / Terms"
      title="Clear rules for learning and play."
      summary="GlobePlay is a geography-learning project. Country facts and boundaries are educational references, not authoritative political or legal determinations. Practice quizzes are kept separate from non-practice mastery; imported history can contain unknown details and is labelled accordingly. Expeditions and daily challenges are available locally; ranked play is optional and its server services remain disabled until reviewed deployment. Keep private backups and exports safe, select only your own history on shared devices, and do not access another person’s account or misuse the service. Local and cloud storage can fail, so progress availability is not guaranteed. Account and data controls are described in Privacy; shared Angular / Next.js account data is not independent while compatibility remains enabled. This implementation notice is not a final reviewed legal agreement."
    />
  );
}
