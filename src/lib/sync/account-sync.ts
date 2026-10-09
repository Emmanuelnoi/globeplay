import type { AccountStore, CloudSnapshot } from "./account-store";
import type { createModernProgressRepository } from "./modern-repository";
import { DeliveryError } from "./delivery-error";
import { retryDelay } from "@/lib/storage/outbox-runner";

type Remote = ReturnType<typeof createModernProgressRepository>;
export function createAccountSync(options: {
  ownerId: string;
  store: AccountStore;
  remote: Remote;
  verifiedOwner: () => Promise<string | null>;
  writesEnabled?: boolean;
  now?: () => number;
}) {
  if (
    options.store.ownerId !== options.ownerId ||
    options.remote.ownerId !== options.ownerId
  )
    throw new Error("Sync dependencies belong to different accounts");
  let disposed = false,
    running = false;
  const now = options.now ?? Date.now;
  async function guard() {
    if (
      disposed ||
      (await options.verifiedOwner()) !== options.ownerId ||
      disposed
    )
      throw new DeliveryError("auth");
  }
  return {
    dispose() {
      disposed = true;
    },
    async status() {
      await guard();
      const operations = await options.store.list();
      await guard();
      const blocked = operations.filter((op) => op.state === "blocked").length;
      const pending = operations.length - blocked;
      return {
        pending,
        blocked,
        writesEnabled: options.writesEnabled === true,
      };
    },
    /** No transport runs on sign-in/mount. Reads and deliveries are explicit. */
    async reconcile() {
      await guard();
      const startedAt = new Date(now()).toISOString();
      const quizzes: CloudSnapshot["quizzes"] = [];
      const discoveries: CloudSnapshot["discoveries"] = [];
      async function pages(kind: "quiz" | "discovery") {
        let after: string | undefined;
        const seen = new Set<string>();
        for (let page = 0; page < 1000; page++) {
          await guard();
          const result =
            kind === "quiz"
              ? await options.remote.quizPage(after)
              : await options.remote.discoveryPage(after);
          if ("quizzes" in result) quizzes.push(...result.quizzes);
          else discoveries.push(...result.discoveries);
          if (!result.next) return;
          if (seen.has(result.next))
            throw new Error("Cloud cursor did not advance; cache retained");
          seen.add(result.next);
          after = result.next;
        }
        throw new Error(
          "Cloud history exceeds safe page limit; cache retained",
        );
      }
      await Promise.all([pages("quiz"), pages("discovery")]);
      await guard();
      const snapshot: CloudSnapshot = {
        schemaVersion: 1,
        ownerId: options.ownerId,
        fetchedAt: startedAt,
        quizzes,
        discoveries,
      };
      const merged = await options.store.saveSnapshot(snapshot);
      await guard();
      return merged;
    },
    async deliver() {
      if (!options.writesEnabled) return "disabled" as const;
      if (running || disposed) return "idle" as const;
      running = true;
      try {
        await guard();
        for (const operation of await options.store.list()) {
          await guard();
          if (operation.ownerId !== options.ownerId)
            throw new Error("Queued account mismatch; data retained");
          if (
            operation.state === "blocked" ||
            operation.attempts >= 5 ||
            (operation.nextAttemptAt &&
              Date.parse(operation.nextAttemptAt) > now())
          )
            continue;
          try {
            const payload = operation.payload;
            const receipt =
              payload.entity === "quiz"
                ? await options.remote.saveQuiz(
                    payload.session,
                    operation.key,
                    payload.contentVersion,
                    payload.scoringVersion,
                  )
                : await options.remote.recordDiscovery(payload.event);
            await guard();
            await options.store.update(operation, receipt);
          } catch (error) {
            // Account switches never acknowledge/drop/fail someone else's queue.
            await guard();
            if (error instanceof DeliveryError && error.kind === "auth")
              throw error;
            const attempts = operation.attempts + 1;
            const failureKind =
              error instanceof DeliveryError && error.kind === "conflict"
                ? ("conflict" as const)
                : ("temporary" as const);
            const blocked =
              attempts >= 5 ||
              (error instanceof DeliveryError && error.kind === "conflict");
            await options.store.update({
              ...operation,
              attempts,
              failureKind,
              state: blocked ? "blocked" : "pending",
              nextAttemptAt: blocked
                ? null
                : new Date(now() + retryDelay(attempts)).toISOString(),
            });
          }
        }
        const remaining = await options.store.list();
        await guard();
        return remaining.some((op) => op.state === "blocked")
          ? ("blocked" as const)
          : remaining.length
            ? ("pending" as const)
            : ("synced" as const);
      } finally {
        running = false;
      }
    },
  };
}
