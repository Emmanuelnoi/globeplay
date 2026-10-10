"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useQuizStore } from "@/stores/quiz-store";
import { usePreferencesStore } from "@/stores/preferences-store";
import { useWorkspaceStore } from "@/stores/workspace-store";

function canAdvance() {
  return (
    !document.hidden &&
    useWorkspaceStore.getState().activeMode === "quiz" &&
    !usePreferencesStore.getState().collapsed.quiz &&
    useQuizStore.getState().saveStatus !== "error"
  );
}

/** Only observed answers may auto-advance. Recovery and interruptions wait for the learner. */
export function useQuizFeedback(visible: boolean) {
  const sessionId = useQuizStore((state) => state.session?.sessionId);
  const questionId = useQuizStore(
    (state) => state.session?.questions[state.session.index]?.id,
  );
  const status = useQuizStore((state) => state.session?.status);
  const failed = useQuizStore((state) => state.saveStatus === "error");
  const [enabled, setEnabled] = useState(
    () => useQuizStore.getState().session?.status !== "feedback",
  );
  const eligible = useRef<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cancel = useCallback(() => {
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = null;
  }, []);
  const setAutoNext = useCallback(
    (value: boolean) => {
      const current = useQuizStore.getState().session;
      if (value && !canAdvance()) return;
      if (value && current?.status === "feedback")
        eligible.current = `${current.sessionId}:${current.questions[current.index].id}`;
      if (!value) cancel();
      setEnabled(value);
    },
    [cancel],
  );

  useEffect(() => {
    const interrupt = () => {
      cancel();
      eligible.current = null;
      setEnabled(false);
    };
    const visibility = () => {
      if (document.hidden) interrupt();
    };
    document.addEventListener("visibilitychange", visibility);
    const unsubscribeMode = useWorkspaceStore.subscribe((state) => {
      if (state.activeMode !== "quiz") interrupt();
    });
    const unsubscribePreferences = usePreferencesStore.subscribe((state) => {
      if (state.collapsed.quiz) interrupt();
    });
    const unsubscribeQuiz = useQuizStore.subscribe((state, previous) => {
      if (
        state.saveStatus === "error" ||
        state.session?.status === "stopped" ||
        (state.session?.status === "feedback" &&
          state.session.sessionId !== previous.session?.sessionId)
      )
        interrupt();
    });
    return () => {
      cancel();
      document.removeEventListener("visibilitychange", visibility);
      unsubscribeMode();
      unsubscribePreferences();
      unsubscribeQuiz();
    };
  }, [cancel]);

  useEffect(() => {
    const key = `${sessionId}:${questionId}`;
    if (status === "question") eligible.current = key;
    if (
      !enabled ||
      !visible ||
      failed ||
      status !== "feedback" ||
      !sessionId ||
      !questionId ||
      eligible.current !== key ||
      !canAdvance()
    )
      return;
    timer.current = setTimeout(() => {
      timer.current = null;
      const current = useQuizStore.getState().session;
      if (
        canAdvance() &&
        current?.sessionId === sessionId &&
        current.status === "feedback" &&
        current.questions[current.index]?.id === questionId &&
        eligible.current === key
      ) {
        eligible.current = null;
        useQuizStore
          .getState()
          .dispatch({ type: "next", questionId, now: Date.now() });
      }
    }, 2_000);
    return cancel;
  }, [sessionId, questionId, status, enabled, visible, failed, cancel]);
  return { autoNext: enabled, setAutoNext };
}
