import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Sign-in unavailable",
  robots: { index: false, follow: false },
};

export default function AuthErrorPage() {
  return (
    <main className="legal-page">
      <article className="legal-page__inner">
        <p className="eyebrow">Account / Try again</p>
        <h1>We couldn’t complete sign-in.</h1>
        <p>
          The link may have expired or the connection may be unavailable. Your
          local progress has not been changed.
        </p>
        <Link href="/">Return to GlobePlay</Link>
      </article>
    </main>
  );
}
