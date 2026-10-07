import type { Metadata } from "next";

import { LegalPlaceholder } from "@/components/legal/legal-placeholder";

export const metadata: Metadata = {
  title: "Privacy",
  robots: { index: false, follow: false },
};

export default function PrivacyPage() {
  return (
    <LegalPlaceholder
      eyebrow="Current behavior / Privacy"
      title="Privacy, in plain language."
      summary="Explore and practice without an account. Quizzes, country discoveries, expeditions, daily learning, achievements and settings are saved in this browser; browser clearing or storage limits can remove them. Device backup is a private download. Signing in uses Supabase authentication but does not claim or upload shared-device history. Cloud learning uploads require explicit consent; you choose which existing quizzes belong to you, and future consent can be paused. Ranked play is a separate optional choice with an unchecked consent control. When competitive services are deployed and available, they store server-issued runs and accepted aggregate results. Public rankings use assigned Explorer pseudonyms, points, correct-answer counts and server duration, not emails or raw account IDs. Local, offline, imported and legacy results are never uploaded automatically as ranking proof. Account Passport and account export remain separate from device totals and backups. Angular and Next.js currently share authentication and compatible learning history, so shared account history changes can affect both. Optional analytics and diagnostics are off by default; no network analytics provider is installed. Enabling coarse analytics never authorizes answer, identity or precise location collection. Account credentials are excluded from progress exports. Cloud deletion remains gated until its scope is approved and deployed; device clearing is a separate choice."
    />
  );
}
