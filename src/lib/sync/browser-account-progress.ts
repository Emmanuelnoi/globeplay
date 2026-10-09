"use client";
import type { AccountClient } from "@/lib/auth/account";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./hosted-database.types";
import {
  createAccountStore,
  discoveryEventSchema,
  type CloudSnapshot,
} from "./account-store";
import { createAccountSync } from "./account-sync";
import { createModernProgressRepository } from "./modern-repository";
import {
  openProgressDatabase,
  type ProgressConnection,
} from "@/lib/storage/database";
import { completedCloudSessionSchema } from "./modern-records";
import { guestOwnershipMarkerSchema } from "@/lib/storage/account-ownership";
import {
  readProgressPermission,
  writeProgressPermission,
} from "./progress-permission";
import { setGameplayOwner } from "./gameplay-owner";
import { DeliveryError } from "./delivery-error";
import { readQuizOrigin } from "./quiz-origin";
import { parseQuizJournal } from "@/lib/quiz/journal";
import { completedSession } from "@/lib/quiz/quiz-reducer";
import { encodeStoredValue } from "@/lib/storage/checksum";

export const CLOUD_RUNTIME_HINT = "globeplay-cloud-runtime-v1";
export interface AccountProgressStatus {
  enabled: boolean;
  pending: number;
  blocked: number;
  online: boolean;
  snapshot: CloudSnapshot | null;
  phase: "paused" | "offline" | "pending" | "attention" | "up-to-date";
}
export interface GuestQuizPreview {
  quizzes: Array<{
    sessionId: string;
    mode: string;
    completedAt: string;
    questionCount: number;
    practice: boolean;
  }>;
  unsupported: number;
  assignedElsewhere: number;
}
export interface AccountDeletionPolicy {
  available: boolean;
  scope?: "shared-account";
  confirmation?: string;
  requiresPassword?: boolean;
}
const recordedContent = "saved-question-snapshot-v1";
const recordedScoring = "recorded-points-v1";

/** Dependency-injected controller; browser wrapper owns connection/SDK lifecycle. */
export function createAccountProgressController(options: {
  ownerId: string;
  client: AccountClient;
  db: ProgressConnection;
  remote: ReturnType<typeof createModernProgressRepository>;
  online?: () => boolean;
  changed?: () => void;
}) {
  const { ownerId, client, db, remote } = options;
  const store = createAccountStore(db, ownerId);
  const online = options.online ?? (() => navigator.onLine);
  let disposed = false,
    verified = false;
  let running: Promise<AccountProgressStatus> | undefined;
  async function guard(allowOffline = false) {
    if (disposed) throw new DeliveryError("auth");
    if (allowOffline && !online() && verified) return ownerId;
    const { data, error } = await client.auth.getUser();
    if (disposed || error || data.user?.id !== ownerId)
      throw new DeliveryError("auth");
    verified = true;
    return ownerId;
  }
  const readOnly = createAccountSync({
    ownerId,
    store,
    remote,
    verifiedOwner: () => guard(),
  });
  const writer = createAccountSync({
    ownerId,
    store,
    remote,
    verifiedOwner: async () => {
      await guard();
      if (!(await readProgressPermission(db, ownerId)))
        throw new DeliveryError("auth");
      return ownerId;
    },
    writesEnabled: true,
  });
  async function status(): Promise<AccountProgressStatus> {
    await guard(true);
    const [enabled, operations, snapshot] = await Promise.all([
      readProgressPermission(db, ownerId),
      store.list(),
      store.readSnapshot(),
    ]);
    await guard(true);
    const blocked = operations.filter((op) => op.state === "blocked").length;
    const pending = operations.length - blocked;
    return {
      enabled,
      pending,
      blocked,
      online: online(),
      snapshot,
      phase: !enabled
        ? "paused"
        : !online()
          ? "offline"
          : blocked
            ? "attention"
            : pending
              ? "pending"
              : "up-to-date",
    };
  }
  async function preview(): Promise<GuestQuizPreview> {
    await guard(true);
    const result: GuestQuizPreview = {
      quizzes: [],
      unsupported: 0,
      assignedElsewhere: 0,
    };
    const tx = db.transaction(["sessions", "metadata"], "readonly");
    void tx.done.catch(() => {});
    for (const raw of await tx.objectStore("sessions").getAll()) {
      if (!raw.data?.completed) continue;
      const parsed = completedCloudSessionSchema.safeParse(raw);
      if (!parsed.success) {
        result.unsupported++;
        continue;
      }
      const binding = await tx
        .objectStore("metadata")
        .get(`cloud-guest-quiz:${raw.id}`);
      if (
        binding &&
        guestOwnershipMarkerSchema.parse(binding).payload.ownerId !== ownerId
      ) {
        result.assignedElsewhere++;
        continue;
      }
      const origin = readQuizOrigin(
        await tx.objectStore("metadata").get(`cloud-quiz-origin:${raw.id}`),
      );
      if (origin && origin.ownerId !== ownerId) {
        result.assignedElsewhere++;
        continue;
      }
      const session = parsed.data;
      // Imported history can lack a practice flag. Only the original native
      // journal/origin proves the default; never invent normal-play provenance.
      if (session.data.configuration.practice === undefined && !origin) {
        const journal = await tx.objectStore("metadata").get(`quiz:${raw.id}`);
        let native = false;
        try {
          native =
            journal?.schemaVersion === 1 &&
            journal.kind === "quiz-journal" &&
            encodeStoredValue(
              completedSession(parseQuizJournal(journal.payload).state),
            ) === encodeStoredValue(session.data);
        } catch {
          /* Unsupported history remains device-only. */
        }
        if (!native) {
          result.unsupported++;
          continue;
        }
      }
      result.quizzes.push({
        sessionId: session.id,
        mode: session.data.configuration.mode,
        completedAt: session.data.endTime!,
        questionCount: session.data.questions.length,
        practice: session.data.configuration.practice === true,
      });
    }
    await tx.done;
    await guard(true);
    return result;
  }
  async function refresh() {
    await guard();
    if (!online()) throw new DeliveryError("temporary");
    await readOnly.reconcile();
    options.changed?.();
    return status();
  }
  function syncNow() {
    if (running) return running;
    running = (async () => {
      await guard(true);
      if (!online() || !(await readProgressPermission(db, ownerId)))
        return status();
      await writer.deliver();
      // A refresh failure never loses a committed queue/receipt; surface it for retry.
      return refresh();
    })().finally(() => {
      running = undefined;
    });
    return running;
  }
  return {
    ownerId,
    status,
    preview,
    refresh,
    syncNow,
    async recordInteraction(raw: unknown) {
      await guard(true);
      const event = discoveryEventSchema.parse(raw);
      if (!(await readProgressPermission(db, ownerId))) return;
      await store.enqueue(
        { entity: "discovery", event },
        `discovery:${event.eventId}`,
      );
      await guard(true);
      options.changed?.();
    },
    async retryFailed() {
      await guard();
      await store.retryTemporaryFailures();
      return syncNow();
    },
    async grant(input: { sessionIds: string[]; confirmFutureProgress: true }) {
      await guard();
      if (
        input.confirmFutureProgress !== true ||
        new Set(input.sessionIds).size !== input.sessionIds.length ||
        input.sessionIds.length > 10000
      )
        throw new Error("Explicit upload consent required");
      const available = await preview();
      const eligible = new Set(available.quizzes.map((q) => q.sessionId));
      if (input.sessionIds.some((id) => !eligible.has(id)))
        throw new Error("Selected history changed; review it again");
      // Stage exact chosen records only. Each transactional claim is durable and
      // idempotent; first-time staging does not grant transport until complete.
      for (const id of input.sessionIds) {
        await guard();
        const origin = readQuizOrigin(
          await db.get("metadata", `cloud-quiz-origin:${id}`),
        );
        if (origin && origin.ownerId !== ownerId)
          throw new Error("Quiz belongs to another account");
        await store.adoptGuestQuiz(
          id,
          origin?.contentVersion ?? recordedContent,
          origin?.scoringVersion ?? recordedScoring,
        );
      }
      await guard();
      await writeProgressPermission(db, ownerId, true);
      await guard();
      options.changed?.();
      return status();
    },
    async pause() {
      await guard(true);
      await writeProgressPermission(db, ownerId, false);
      options.changed?.();
      return status();
    },
    async exportData() {
      await guard();
      const snapshot = await readOnly.reconcile();
      const profile = await remote.profile();
      await guard();
      return {
        format: "globeplay-account-export",
        formatVersion: 1,
        exportedAt: new Date().toISOString(),
        profile,
        quizzes: snapshot.quizzes,
        discoveries: snapshot.discoveries,
        note: "Private learning history. Credentials, device guest history, operational receipts and other accounts are excluded.",
      };
    },
    async deletionPolicy(): Promise<AccountDeletionPolicy> {
      await guard();
      const reply = await fetch("/auth/data", {
        credentials: "same-origin",
        cache: "no-store",
      });
      await guard();
      if (!reply.ok) return { available: false };
      const value = await reply.json();
      return value?.available === true &&
        value.scope === "shared-account" &&
        value.confirmation === "DELETE SHARED ACCOUNT" &&
        value.requiresPassword === true
        ? {
            available: true,
            scope: "shared-account",
            confirmation: "DELETE SHARED ACCOUNT",
            requiresPassword: true,
          }
        : { available: false };
    },
    async deleteAccount(input: { confirmation: string; password: string }) {
      await guard();
      if (
        input.confirmation !== "DELETE SHARED ACCOUNT" ||
        !input.password ||
        input.password.length > 1024
      )
        throw new Error("Confirm shared-account deletion");
      // Stop this owner's deliveries before the destructive request; failures
      // retain pending records/local history in a visibly paused state.
      await writeProgressPermission(db, ownerId, false);
      setGameplayOwner(null);
      const reply = await fetch("/auth/data", {
        method: "POST",
        credentials: "same-origin",
        cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          expectedUserId: ownerId,
          confirmation: input.confirmation,
          password: input.password,
        }),
      });
      const result = await reply.json();
      if (!reply.ok || result?.ok !== true || result.deletedOwnerId !== ownerId)
        throw new Error(
          "Account deletion did not complete; local history retained",
        );
      // Exact owner namespaces only. Immutable history markers stay, guest records
      // never enter this transaction. Server deletion success is distinct from cleanup.
      let deviceCleanup = true;
      try {
        const tx = db.transaction("metadata", "readwrite");
        void tx.done.catch(() => {});
        for (const row of await tx.store.getAll()) {
          if (
            [
              `cloud-snapshot:${ownerId}`,
              `cloud-consent:${ownerId}`,
              `cloud-permission:${ownerId}`,
            ].includes(row.id) ||
            row.id.startsWith(`cloud-operation:${ownerId}:`)
          )
            await tx.store.delete(row.id);
        }
        await tx.done;
      } catch {
        deviceCleanup = false;
      }
      const accountChanged = disposed;
      disposed = true;
      readOnly.dispose();
      writer.dispose();
      // Auth events close this controller immediately. Never sign out a new
      // account that arrived while the older account's deletion was in flight.
      if (!accountChanged)
        await client.auth.signOut({ scope: "local" }).catch(() => undefined);
      options.changed?.();
      return { deleted: true as const, deviceCleanup };
    },
    close() {
      disposed = true;
      readOnly.dispose();
      writer.dispose();
    },
  };
}
export type BrowserAccountProgress = Awaited<
  ReturnType<typeof openBrowserAccountProgress>
>;

export async function openBrowserAccountProgress(
  ownerId: string,
  client: AccountClient,
) {
  const { getBrowserAuthClient } = await import("@/lib/auth/browser");
  const sdk = getBrowserAuthClient();
  if (!sdk) throw new DeliveryError("auth");
  const db = await openProgressDatabase();
  const controller = createAccountProgressController({
    ownerId,
    client,
    db,
    remote: createModernProgressRepository(
      sdk as SupabaseClient<Database>,
      ownerId,
    ),
    changed: () =>
      window.dispatchEvent(new Event("globeplay:account-progress-changed")),
  });
  const { data } = client.auth.onAuthStateChange((event) => {
    if (event !== "INITIAL_SESSION") controller.close();
  });
  try {
    await controller.status();
  } catch (error) {
    controller.close();
    data.subscription.unsubscribe();
    db.close();
    throw error;
  }
  return {
    ...controller,
    async grant(input: { sessionIds: string[]; confirmFutureProgress: true }) {
      const result = await controller.grant(input);
      try {
        window.localStorage.setItem(CLOUD_RUNTIME_HINT, "1");
      } catch {
        /* optional reload hint */
      }
      window.dispatchEvent(new Event("globeplay:start-cloud-runtime"));
      return result;
    },
    async pause() {
      const result = await controller.pause();
      setGameplayOwner(null);
      window.dispatchEvent(new Event("globeplay:start-cloud-runtime"));
      return result;
    },
    close() {
      controller.close();
      data.subscription.unsubscribe();
      db.close();
    },
  };
}

/** One workspace-owned manager; no SDK is loaded until explicit grant/reload hint. */
export function startBrowserCloudProgress() {
  let disposed = false,
    revision = 0;
  let controller:
    Awaited<ReturnType<typeof openBrowserAccountProgress>> | undefined;
  let unsubscribe: (() => void) | undefined;
  let booting = false,
    requested = false;
  const changed = async () => {
    if (!controller || disposed) return;
    try {
      const state = await controller.status();
      if (disposed) return;
      if (!state.enabled) {
        setGameplayOwner(null);
        return;
      }
      // owner is provided only after fresh verified identity and explicit permission.
      await controller.syncNow();
    } catch {
      /* Account UI exposes retryable status; device writes remain intact. */
    }
  };
  async function boot() {
    if (disposed) return;
    if (booting) {
      requested = true;
      return;
    }
    booting = true;
    const current = ++revision;
    controller?.close();
    controller = undefined;
    setGameplayOwner(null);
    try {
      const { getBrowserAuthClient } = await import("@/lib/auth/browser");
      const client = getBrowserAuthClient();
      if (!client) return;
      if (!unsubscribe) {
        const subscription = client.auth.onAuthStateChange((event) => {
          if (event === "INITIAL_SESSION") return;
          revision++;
          controller?.close();
          controller = undefined;
          setGameplayOwner(null);
          setTimeout(() => {
            void boot();
          }, 0);
        });
        unsubscribe = () => subscription.data.subscription.unsubscribe();
      }
      const { data, error } = await client.auth.getUser();
      if (error || !data.user || disposed || current !== revision) return;
      const opened = await openBrowserAccountProgress(data.user.id, client);
      if (disposed || current !== revision) {
        opened.close();
        return;
      }
      controller = opened;
      const state = await opened.status();
      if (state.enabled && !disposed && current === revision)
        setGameplayOwner(data.user.id);
      await changed();
    } catch {
      setGameplayOwner(null);
    } finally {
      booting = false;
      if (!disposed && (requested || current !== revision)) {
        requested = false;
        setTimeout(() => {
          void boot();
        }, 0);
      }
    }
  }
  const start = () => {
    void boot();
  };
  const update = () => {
    void changed();
  };
  const interaction = (event: Event) => {
    const detail = (event as CustomEvent<{ ownerId: string; event: unknown }>)
      .detail;
    const current = controller;
    if (!current || detail?.ownerId !== current.ownerId) return;
    void current
      .recordInteraction(detail.event)
      .then(() => changed())
      .catch(() => {
        /* Device history remains; account UI exposes unavailable status. */
      });
  };
  window.addEventListener("globeplay:start-cloud-runtime", start);
  window.addEventListener("globeplay:quiz-saved", update);
  window.addEventListener("globeplay:discovery-saved", update);
  window.addEventListener("globeplay:account-interaction", interaction);
  window.addEventListener("online", start);
  const timer = setInterval(update, 30000);
  try {
    if (window.localStorage.getItem(CLOUD_RUNTIME_HINT) === "1") start();
  } catch {
    /* anonymous use remains available */
  }
  return () => {
    disposed = true;
    revision++;
    clearInterval(timer);
    controller?.close();
    unsubscribe?.();
    setGameplayOwner(null);
    window.removeEventListener("globeplay:start-cloud-runtime", start);
    window.removeEventListener("globeplay:quiz-saved", update);
    window.removeEventListener("globeplay:discovery-saved", update);
    window.removeEventListener("globeplay:account-interaction", interaction);
    window.removeEventListener("online", start);
  };
}
