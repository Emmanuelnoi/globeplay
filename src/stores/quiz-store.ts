import { create } from "zustand";
import type { QuizConfiguration, RecentCountries } from "@/lib/quiz/contracts";
import type { QuizEvent, QuizState } from "@/lib/quiz/quiz-reducer";
import type { QuizJournal } from "@/lib/quiz/journal";
import type { QuizRepository } from "@/lib/quiz/persistence";
import type { Session, Stats } from "@/lib/storage/schemas";
import { useWorkspaceStore } from "./workspace-store";
import { captureGameplayOwner } from "@/lib/sync/gameplay-owner";

interface QuizStore {
  session: QuizState | null;
  recent: RecentCountries;
  starting: boolean;
  error: string;
  saveStatus: "loading" | "saving" | "saved" | "error";
  saveError: string;
  recoveries: QuizJournal[];
  history: Session[];
  stats: Stats | null;
  reviewCountryId: string | null;
  reviewFocusVersion: number;
  initialize: () => Promise<void>;
  retrySave: () => Promise<void>;
  recover: (journal: QuizJournal) => Promise<void>;
  practice: () => Promise<void>;
  start: (configuration: QuizConfiguration) => Promise<void>;
  dispatch: (event: QuizEvent) => void;
  reset: () => void;
}
let reducer: typeof import("@/lib/quiz/quiz-reducer").quizReducer | undefined;
let generation = 0;
let repository: QuizRepository | undefined;
let initialization: Promise<void> | undefined;
let writes = Promise.resolve();
let pending = 0;
let lastCheckpoint = 0;
const revisions = new Map<string, number>();
const accountOwners = new Map<string, string | null>();
let tabOwner: string | undefined;
const owner = () => (tabOwner ??= crypto.randomUUID());
async function refreshQuizRecords() {
  if (!repository) return;
  const data = await repository.load();
  useQuizStore.setState({
    ...(!useQuizStore.getState().session && data.journals[0]
      ? { recent: data.journals[0].recent }
      : {}),
    history: data.history,
    stats: data.stats,
    recoveries: data.journals.filter(
      (journal) => !["completed", "stopped"].includes(journal.state.status),
    ),
    ...(data.invalid
      ? {
          saveError:
            "An unreadable quiz checkpoint was retained. Other saved progress is safe.",
        }
      : {}),
  });
  window.dispatchEvent(new Event("globeplay:quiz-saved"));
}
function persist(state: QuizState, recent: RecentCountries): Promise<void> {
  pending++;
  useQuizStore.setState({ saveStatus: "saving" });
  lastCheckpoint = state.lastEventAt;
  const job = writes.then(async () => {
    await useQuizStore.getState().initialize();
    if (!repository) throw new Error("Device storage is unavailable");
    const expected = revisions.get(state.sessionId) ?? 0;
    const saved = await repository.save(
      { state, recent, revision: expected + 1, owner: owner() },
      expected,
      accountOwners.get(state.sessionId),
    );
    revisions.set(state.sessionId, saved.revision);
    if (state.status === "completed" || state.status === "stopped")
      await refreshQuizRecords();
  });
  writes = job
    .catch((error: unknown) => {
      useQuizStore.setState({
        saveStatus: "error",
        saveError:
          error instanceof Error && error.name === "QuizConflictError"
            ? error.message
            : "Quiz could not save on this device. Your in-tab answers are kept; retry before reloading.",
      });
    })
    .then(() => {
      pending--;
      if (pending === 0)
        useQuizStore.setState(
          useQuizStore.getState().saveStatus === "error"
            ? { saveStatus: "error" }
            : { saveStatus: "saved", saveError: "" },
        );
    });
  return writes;
}
/** Lazy storage and engine bridge. Each tab owns its run; revisions prevent stale overwrites. */
export const useQuizStore = create<QuizStore>((set, get) => ({
  session: null,
  recent: {},
  starting: false,
  error: "",
  saveStatus: "loading",
  saveError: "",
  recoveries: [],
  history: [],
  stats: null,
  reviewCountryId: null,
  reviewFocusVersion: 0,
  initialize: async () => {
    initialization ??= (async () => {
      try {
        const [{ openProgressDatabase }, { createQuizRepository }, engine] =
          await Promise.all([
            import("@/lib/storage/database"),
            import("@/lib/quiz/persistence"),
            import("@/lib/quiz/quiz-reducer"),
          ]);
        reducer = engine.quizReducer;
        repository = createQuizRepository(await openProgressDatabase());
        await refreshQuizRecords();
        if (!get().session && !get().starting && pending === 0)
          set({ saveStatus: "saved" });
      } catch {
        set({
          saveStatus: "error",
          saveError:
            "Quiz storage unavailable. You can still play in this tab; reload recovery is unavailable.",
        });
      }
    })();
    await initialization;
  },
  retrySave: async () => {
    if (!repository) initialization = undefined;
    await get().initialize();
    const { session, recent } = get();
    if (session) await persist(session, recent);
  },
  start: async (configuration) => {
    if (
      get().starting ||
      (get().session &&
        !["completed", "stopped"].includes(get().session!.status))
    )
      return;
    const currentGeneration = ++generation;
    const accountOwner = captureGameplayOwner()?.ownerId ?? null;
    set({ starting: true, error: "" });
    try {
      const [engine, generator] = await Promise.all([
        import("@/lib/quiz/quiz-reducer"),
        import("@/lib/quiz/question-generator"),
      ]);
      if (currentGeneration !== generation) return;
      const plan = generator.generateQuiz(configuration, get().recent);
      let session = engine.createQuizState(
        crypto.randomUUID(),
        configuration,
        plan.questions,
        Date.now(),
      );
      reducer = engine.quizReducer;
      accountOwners.set(session.sessionId, accountOwner);
      if (document.hidden || useWorkspaceStore.getState().activeMode !== "quiz")
        session = reducer(session, { type: "pause", now: session.startedAt });
      set({
        session,
        recent: plan.recent,
        starting: false,
        reviewCountryId: null,
      });
      void persist(session, plan.recent);
    } catch {
      if (currentGeneration === generation)
        set({
          starting: false,
          error:
            "Could not prepare this quiz. Try again; your exploration was kept.",
        });
    }
  },
  recover: async (journal) => {
    if (get().session || get().starting) return;
    const engine = await import("@/lib/quiz/quiz-reducer");
    const { parseQuizJournal, recoverQuizState } =
      await import("@/lib/quiz/journal");
    if (get().session || get().starting) return;
    const checked = parseQuizJournal(journal);
    reducer = engine.quizReducer;
    revisions.set(checked.state.sessionId, checked.revision);
    const session = recoverQuizState(checked.state);
    set({ session, recent: checked.recent, reviewCountryId: null });
    await persist(session, checked.recent);
  },
  practice: async () => {
    const previous = get().session;
    if (
      !previous ||
      previous.status !== "completed" ||
      pending > 0 ||
      get().saveStatus === "error"
    )
      return;
    const missed = previous.questions.filter((question) =>
      previous.results.some(
        (result) => result.questionId === question.id && !result.isCorrect,
      ),
    );
    if (!missed.length) return;
    const engine = await import("@/lib/quiz/quiz-reducer");
    if (get().session !== previous) return;
    const session = engine.createQuizState(
      crypto.randomUUID(),
      {
        ...previous.configuration,
        seed: crypto.randomUUID(),
        questionCount: missed.length,
        practice: true,
      },
      missed,
      Date.now(),
    );
    accountOwners.set(
      session.sessionId,
      captureGameplayOwner()?.ownerId ?? null,
    );
    set({ session, reviewCountryId: null });
    void persist(session, get().recent);
  },
  dispatch: (event) => {
    const session = get().session;
    if (!session || !reducer) return;
    const next = reducer(session, event);
    if (next === session) return;
    set({ session: next });
    if (
      event.type !== "tick" ||
      next.status !== session.status ||
      next.lastEventAt - lastCheckpoint >= 5_000
    )
      void persist(next, get().recent);
  },
  reset: () => {
    generation++;
    const { session, recent } = get();
    if (
      session &&
      reducer &&
      !["completed", "stopped"].includes(session.status)
    )
      void persist(reducer(session, { type: "stop", now: Date.now() }), recent);
    set({ session: null, starting: false, error: "", reviewCountryId: null });
  },
}));
export function selectQuizCountry(countryId: string) {
  const { session, dispatch } = useQuizStore.getState();
  if (
    session?.configuration.mode !== "find-country" ||
    session.status !== "question"
  )
    return;
  dispatch({
    type: "select",
    questionId: session.questions[session.index].id,
    answer: countryId,
    now: Date.now(),
  });
}
export function hasUnsavedQuiz() {
  const state = useQuizStore.getState();
  return pending > 0 || Boolean(state.session && state.saveStatus !== "saved");
}
export function hasActiveQuiz() {
  const { session } = useQuizStore.getState();
  return Boolean(session && !["completed", "stopped"].includes(session.status));
}

/** Await queued transactions, e.g. before asserting a committed leave/reload state. */
export function flushQuizWrites() {
  return writes;
}
