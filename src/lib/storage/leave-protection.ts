import { useLocalProgressStore } from "@/stores/local-progress-store";
import { usePreferencesStore } from "@/stores/preferences-store";
import { useDiscoveryStore } from "@/stores/discovery-store";
import { hasUnsavedQuiz, useQuizStore } from "@/stores/quiz-store";

export function hasUnsavedLocalChanges() {
  const progress = useLocalProgressStore.getState();
  return (
    hasUnsavedQuiz() ||
    progress.unsaved > 0 ||
    progress.status === "saving" ||
    (progress.status === "loading" &&
      Object.keys(useDiscoveryStore.getState().records).length > 0) ||
    Object.keys(usePreferencesStore.getState().dirty).length > 0
  );
}

/** Conditional listener avoids normal-navigation prompts and permanent bfcache cost. */
export function startLeaveProtection() {
  let attached = false;
  const warn = (event: BeforeUnloadEvent) => {
    if (!hasUnsavedLocalChanges()) return;
    event.preventDefault();
    event.returnValue = "";
  };
  const update = () => {
    const needed = hasUnsavedLocalChanges();
    if (needed === attached) return;
    attached = needed;
    if (attached) window.addEventListener("beforeunload", warn);
    else window.removeEventListener("beforeunload", warn);
  };
  const unsubscribeProgress = useLocalProgressStore.subscribe(update);
  const unsubscribePreferences = usePreferencesStore.subscribe(update);
  const unsubscribeDiscovery = useDiscoveryStore.subscribe(update);
  const unsubscribeQuiz = useQuizStore.subscribe(update);
  update();
  return () => {
    unsubscribeProgress();
    unsubscribePreferences();
    unsubscribeDiscovery();
    unsubscribeQuiz();
    window.removeEventListener("beforeunload", warn);
  };
}
