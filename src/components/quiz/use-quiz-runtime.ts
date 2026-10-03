"use client";
import { useEffect } from "react";
import { useQuizStore } from "@/stores/quiz-store";

/** One timer and visibility listener, scoped to the visible quiz, never the globe render loop. */
export function useQuizRuntime(visible: boolean) {
  const status = useQuizStore((state) => state.session?.status);
  const questionId = useQuizStore(
    (state) => state.session?.questions[state.session.index].id,
  );
  useEffect(() => {
    const pause = () =>
      useQuizStore.getState().dispatch({ type: "pause", now: Date.now() });
    if (!visible || document.hidden) {
      pause();
      return;
    }
    if (status !== "question" || !questionId) return;
    const tick = () =>
      useQuizStore
        .getState()
        .dispatch({ type: "tick", questionId, now: Date.now() });
    const visibility = () => {
      if (document.hidden) pause();
    };
    const interval = window.setInterval(tick, 250);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", visibility);
      if (
        useQuizStore.getState().session?.questions[
          useQuizStore.getState().session!.index
        ].id === questionId
      )
        pause();
    };
  }, [visible, status, questionId]);
}
