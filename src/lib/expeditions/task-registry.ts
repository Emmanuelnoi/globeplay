import { z } from "zod";
import { expeditionCountrySchema, type ExpeditionTask } from "./contracts";

type TaskOf<K extends ExpeditionTask["type"]> = Extract<
  ExpeditionTask,
  { type: K }
>;
type RegistryEntry<K extends ExpeditionTask["type"]> = {
  validate: (task: TaskOf<K>, raw: unknown) => string | string[] | null;
  evaluate: (task: TaskOf<K>, answer: string | string[]) => boolean;
  correctAnswer: (task: TaskOf<K>) => string | string[];
};
type ChoiceTask = TaskOf<"multiple-choice" | "compare-insight" | "route-clue">;
const choice = {
  validate: (task: ChoiceTask, raw: unknown) =>
    typeof raw === "string" && task.options.some((option) => option.id === raw)
      ? raw
      : null,
  evaluate: (task: ChoiceTask, answer: string | string[]) =>
    answer === task.answerId,
  correctAnswer: (task: ChoiceTask) => task.answerId,
};

/** Task-type dispatch only. The runner must never branch on expedition identity. */
export const taskRegistry = {
  "locate-country": {
    validate: (_task, raw) => {
      const result = expeditionCountrySchema.safeParse(raw);
      return result.success ? result.data : null;
    },
    evaluate: (task, answer) => answer === task.answerCountryId,
    correctAnswer: (task) => task.answerCountryId,
  },
  "multiple-choice": choice,
  "compare-insight": choice,
  "route-clue": choice,
  "order-places": {
    validate: (task, raw) => {
      const result = z.array(z.string()).min(2).max(8).safeParse(raw);
      if (!result.success) return null;
      const answer = result.data;
      const ids = new Set(task.places.map((place) => place.id));
      return answer.length === ids.size &&
        new Set(answer).size === ids.size &&
        answer.every((id) => ids.has(id))
        ? answer
        : null;
    },
    evaluate: (task, answer) =>
      Array.isArray(answer) &&
      answer.every((id, index) => id === task.answerOrder[index]),
    correctAnswer: (task) => [...task.answerOrder],
  },
} satisfies { [K in ExpeditionTask["type"]]: RegistryEntry<K> };

export type TaskEvaluation = {
  answer: string | string[];
  correctAnswer: string | string[];
  correct: boolean;
  earnedPoints: number;
  possiblePoints: number;
  hintIndices: number[];
};

function evaluateTyped<K extends ExpeditionTask["type"]>(
  entry: RegistryEntry<K>,
  task: TaskOf<K>,
  raw: unknown,
  hints: readonly number[],
): TaskEvaluation | null {
  const answer = entry.validate(task, raw);
  if (
    answer === null ||
    hints.some(
      (index) =>
        !Number.isInteger(index) || index < 0 || index >= task.hints.length,
    )
  )
    return null;
  const hintIndices = [...new Set(hints)].sort((a, b) => a - b);
  const possiblePoints = Math.max(
    0,
    task.points -
      hintIndices.reduce((cost, index) => cost + task.hints[index].cost, 0),
  );
  const correct = entry.evaluate(task, answer);
  return {
    answer,
    correctAnswer: entry.correctAnswer(task),
    correct,
    earnedPoints: correct ? possiblePoints : 0,
    possiblePoints,
    hintIndices,
  };
}

export function evaluateTask(
  task: ExpeditionTask,
  answer: unknown,
  hints: readonly number[] = [],
): TaskEvaluation | null {
  switch (task.type) {
    case "locate-country":
      return evaluateTyped(taskRegistry[task.type], task, answer, hints);
    case "multiple-choice":
      return evaluateTyped(taskRegistry[task.type], task, answer, hints);
    case "compare-insight":
      return evaluateTyped(taskRegistry[task.type], task, answer, hints);
    case "route-clue":
      return evaluateTyped(taskRegistry[task.type], task, answer, hints);
    case "order-places":
      return evaluateTyped(taskRegistry[task.type], task, answer, hints);
  }
}
