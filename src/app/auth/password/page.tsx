import Link from "next/link";
import type { Metadata } from "next";
import { PasswordForm } from "@/components/account/password-form";

export const metadata: Metadata = {
  title: "Update password",
  robots: { index: false, follow: false },
};
export default function PasswordPage() {
  return (
    <main className="legal-page">
      <article className="legal-page__inner">
        <p className="eyebrow">Account / Password</p>
        <h1>Choose a new password.</h1>
        <PasswordForm />
        <Link href="/">Return to GlobePlay</Link>
      </article>
    </main>
  );
}
