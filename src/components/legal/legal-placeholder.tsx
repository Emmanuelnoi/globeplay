import Link from "next/link";

interface LegalPlaceholderProps {
  eyebrow: string;
  title: string;
  summary: string;
}

export function LegalPlaceholder({
  eyebrow,
  title,
  summary,
}: LegalPlaceholderProps) {
  return (
    <main className="legal-page">
      <article className="legal-page__inner">
        <p className="eyebrow">{eyebrow}</p>
        <h1>{title}</h1>
        <p>{summary}</p>
        <div className="legal-notice" role="note">
          <p className="eyebrow">Not production legal copy</p>
          <p>
            This route is an explicit Sprint 1 placeholder. It must receive
            product and legal approval after account, analytics, monitoring,
            retention, export, and deletion behavior is finalized.
          </p>
        </div>
        <nav aria-label="Legal pages">
          <Link href="/">Return to GlobePlay</Link>
          <Link href="/privacy">Privacy</Link>
          <Link href="/terms">Terms</Link>
          <Link href="/accessibility">Accessibility</Link>
        </nav>
      </article>
    </main>
  );
}
