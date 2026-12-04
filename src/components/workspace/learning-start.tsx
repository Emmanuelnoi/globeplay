"use client";

import { Route } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { EXPEDITION_CATALOG } from "@/lib/expeditions/catalog";
import type { LearningIntent } from "@/lib/workspace/navigation";
import { useDiscoveryStore } from "@/stores/discovery-store";
import { useQuizStore } from "@/stores/quiz-store";

const suggested = EXPEDITION_CATALOG.find(
  (pack) => pack.id === "capital-relay",
)!;

export function LearningStart({
  onNavigate,
}: {
  onNavigate: (intent: LearningIntent) => void;
}) {
  const explored = useDiscoveryStore(
    (state) => Object.keys(state.records).length > 0,
  );
  const hasQuiz = useQuizStore((state) =>
    Boolean(state.session || state.history.length || state.recoveries.length),
  );
  const returning = explored || hasQuiz;
  return (
    <section className="learning-start" aria-label="Choose a learning activity">
      <div>
        <strong>
          {returning
            ? "Pick up where you left off"
            : `Start with ${suggested.title}`}
        </strong>
        <span>
          {returning
            ? "Continue a saved activity or review your quizzes."
            : `Match six capitals to their countries · About ${suggested.durationMinutes} min`}
        </span>
      </div>
      <div className="learning-start-actions">
        <Button
          variant="primary"
          onClick={() =>
            onNavigate(
              returning
                ? { kind: "learning" }
                : { kind: "expedition", id: suggested.id },
            )
          }
        >
          <Icon icon={Route} size={16} />{" "}
          {returning ? "Your next step" : "Preview journey"}
        </Button>
        <Button
          variant="secondary"
          onClick={() => onNavigate({ kind: "quiz" })}
        >
          Quick quiz
        </Button>
      </div>
    </section>
  );
}
