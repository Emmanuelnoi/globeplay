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
      summary="Explore and play without an account. Quizzes, country discoveries, achievements and settings are saved in this browser; browser clearing or storage limits can remove them. Device backup is a private download. Signing in uses Supabase authentication but does not claim or upload shared-device history. Cloud uploads require explicit consent; you choose which existing quizzes belong to you, and future consent can be paused. Account Passport and account export are separate from device totals and backups. Angular and Next.js currently share authentication and compatible learning history, so changes to shared account history can affect both. Optional diagnostics remain off unless enabled; account credentials are not included in progress exports. Cloud deletion is gated until its scope is approved and deployed; device clearing is a separate choice."
    />
  );
}
