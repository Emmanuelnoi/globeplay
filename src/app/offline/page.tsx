import Link from "next/link";
import { WifiOff } from "lucide-react";

export default function OfflinePage() {
  return (
    <main className="system-page">
      <section className="system-page__inner">
        <WifiOff aria-hidden="true" color="var(--warning)" size={28} />
        <p className="eyebrow">Connection / Offline</p>
        <h1>You are off the grid.</h1>
        <p>
          The offline product cache arrives with local-first persistence. For
          now, reconnect and return to the workspace.
        </p>
        <nav>
          <Link href="/">Retry GlobePlay</Link>
        </nav>
      </section>
    </main>
  );
}
