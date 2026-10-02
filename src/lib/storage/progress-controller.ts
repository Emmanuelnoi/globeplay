import type { DiscoveryIntent, DiscoverySource } from "./discovery-intent";
import type { ProgressWriter, ProgressSnapshot } from "./progress-writer";
import type { Discovery } from "./schemas";
import type { LocalProgressStatus } from "@/stores/local-progress-store";

interface ProgressSession {
  writer: ProgressWriter;
  close(): void;
}
interface ControllerDependencies {
  initialize(): Promise<ProgressSession>;
  records(): Record<string, DiscoveryIntent>;
  subscribe(listener: () => void): () => void;
  hydrate(records: DiscoveryIntent[]): void;
  publish(state: Omit<LocalProgressStatus, "online">): void;
  onCommit?(): void;
}
function projectDiscovery(record: Discovery): DiscoveryIntent {
  const method = record.data.discoveryMethod;
  const source: DiscoverySource =
    method === "search" ? "search" : method === "facts" ? "facts" : "globe";
  return {
    countryId: record.id,
    firstDiscoveredAt: record.data.firstDiscoveredAt,
    source,
  };
}

/** UI intent is buffered before hydration; only committed writes are reported saved. */
export function createProgressController(dependencies: ControllerDependencies) {
  const pending = new Map<string, DiscoveryIntent>();
  const saved = new Set<string>();
  let session: ProgressSession | undefined,
    unsubscribe: (() => void) | undefined;
  let disposed = false,
    opening = false,
    failed = false,
    queued = 0;
  let flushing: Promise<void> | undefined;
  let revision = 0,
    refreshGeneration = 0;
  function publish(status: LocalProgressStatus["status"]) {
    if (!disposed)
      dependencies.publish({ status, queued, unsaved: pending.size });
  }
  function hydrate(snapshot: ProgressSnapshot) {
    for (const record of snapshot.discoveries) {
      saved.add(record.id);
      pending.delete(record.id);
    }
    queued = snapshot.queued;
    dependencies.hydrate(snapshot.discoveries.map(projectDiscovery));
  }
  function collect() {
    for (const record of Object.values(dependencies.records())) {
      if (!saved.has(record.countryId) && !pending.has(record.countryId))
        pending.set(record.countryId, record);
    }
    publish(
      failed
        ? "error"
        : opening || !session
          ? "loading"
          : pending.size
            ? "saving"
            : "ready",
    );
    if (session && !opening && !failed && pending.size) void flush();
  }
  function flush(): Promise<void> {
    if (flushing) return flushing;
    if (!session || disposed || failed) return Promise.resolve();
    const active = session;
    flushing = (async () => {
      publish(pending.size ? "saving" : "ready");
      while (pending.size && !disposed) {
        const intent = pending.values().next().value!;
        const result = await active.writer.recordDiscovery(intent);
        if (disposed) return;
        revision++;
        saved.add(intent.countryId);
        pending.delete(intent.countryId);
        queued = result.queued;
        dependencies.hydrate([projectDiscovery(result.record)]);
        dependencies.onCommit?.();
      }
      publish("ready");
    })()
      .catch(() => {
        failed = true;
        publish("error");
      })
      .finally(() => {
        flushing = undefined;
        if (pending.size && !failed && !disposed) void flush();
      });
    return flushing;
  }
  async function open() {
    if (opening || disposed) return;
    opening = true;
    refreshGeneration++;
    failed = false;
    session?.close();
    session = undefined;
    saved.clear();
    collect();
    try {
      const initialized = await dependencies.initialize();
      if (disposed) {
        initialized.close();
        return;
      }
      session = initialized;
      const snapshot = await session.writer.snapshot();
      if (disposed) return;
      hydrate(snapshot);
    } catch {
      failed = true;
      session?.close();
      session = undefined;
      publish("error");
    } finally {
      opening = false;
    }
    if (!failed && !disposed) await flush();
  }
  return {
    async start() {
      if (unsubscribe || disposed) return;
      unsubscribe = dependencies.subscribe(collect);
      await open();
    },
    async retry() {
      await flushing;
      await open();
    },
    async refresh() {
      if (!session || opening || failed || disposed) return;
      const active = session;
      const generation = ++refreshGeneration;
      const capturedRevision = revision;
      try {
        const snapshot = await active.writer.snapshot();
        if (
          disposed ||
          opening ||
          failed ||
          session !== active ||
          generation !== refreshGeneration ||
          capturedRevision !== revision
        )
          return;
        hydrate(snapshot);
        publish(pending.size ? "saving" : "ready");
      } catch {
        if (
          disposed ||
          opening ||
          session !== active ||
          generation !== refreshGeneration
        )
          return;
        failed = true;
        publish("error");
      }
    },
    dispose() {
      disposed = true;
      unsubscribe?.();
      session?.close();
    },
  };
}
