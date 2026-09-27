import Link from "next/link";
import { MapPinned } from "lucide-react";

export default function NotFound() {
  return (
    <main className="system-page">
      <section className="system-page__inner">
        <MapPinned aria-hidden="true" color="var(--accent)" size={28} />
        <p className="eyebrow">404 / Uncharted coordinate</p>
        <h1>This place is not on the map.</h1>
        <p>The requested route does not exist or has moved.</p>
        <nav>
          <Link href="/">Return to the world workspace</Link>
        </nav>
      </section>
    </main>
  );
}
