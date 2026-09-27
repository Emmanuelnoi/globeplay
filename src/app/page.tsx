export default function Home() {
  return (
    <main className="grid min-h-dvh place-items-center overflow-hidden bg-background p-6 text-foreground">
      <div
        aria-hidden="true"
        className="fixed inset-0 bg-[radial-gradient(circle_at_50%_32%,rgba(67,217,209,0.14),transparent_32%)]"
      />
      <section className="relative max-w-2xl text-center">
        <p className="font-mono text-xs uppercase tracking-[0.3em] text-cyan">
          Next.js environment ready
        </p>
        <h1 className="mt-5 text-5xl font-extrabold tracking-[-0.06em] sm:text-7xl">
          GLOBE<span className="text-cyan">PLAY</span>
        </h1>
        <p className="mx-auto mt-5 max-w-lg text-base leading-7 text-muted sm:text-lg">
          A clean React foundation for turning world exploration into play. The
          product sprint has not started yet.
        </p>
        <div className="mx-auto mt-8 inline-flex rounded-full border border-line bg-surface px-5 py-3 font-mono text-xs uppercase tracking-[0.16em] text-amber">
          Foundation · Build verified
        </div>
      </section>
    </main>
  );
}
