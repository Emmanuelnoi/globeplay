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
          This view is not available offline. If you previously downloaded the
          globe, you can still explore countries and save progress on this
          device.
        </p>
        <nav>
          <Link href="/">Retry GlobePlay</Link>
        </nav>
      </section>
    </main>
  );
}
