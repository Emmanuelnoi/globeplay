import type { Expedition, ExpeditionTask } from "../contracts";

export const REVIEW_DATE = "2026-10-04";
export const source = (
  id: string,
  title: string,
  publisher: string,
  url: string,
  publishedOn = "undated",
) => ({
  id,
  title,
  publisher,
  url,
  publishedOn,
  accessedOn: REVIEW_DATE,
});
export const taskBase = (
  prompt: string,
  explanation: string,
  sourceIds: string[],
  hint: string,
) => ({
  version: 1 as const,
  prompt,
  accessiblePrompt: prompt,
  explanation,
  sourceIds,
  points: 100,
  hints: [{ text: hint, cost: 20 }],
});
export function choice(
  prompt: string,
  options: [string, string][],
  answerId: string,
  explanation: string,
  sourceIds: string[],
  hint: string,
  type: "multiple-choice" | "route-clue" = "multiple-choice",
): ExpeditionTask {
  return {
    ...taskBase(prompt, explanation, sourceIds, hint),
    type,
    options: options.map(([id, label]) => ({ id, label })),
    answerId,
  };
}
export function locate(
  prompt: string,
  answerCountryId: string,
  explanation: string,
  sourceIds: string[],
  hint: string,
): ExpeditionTask {
  return {
    ...taskBase(prompt, explanation, sourceIds, hint),
    type: "locate-country",
    answerCountryId,
  };
}
export function order(
  prompt: string,
  places: [string, string, string][],
  answerOrder: string[],
  explanation: string,
  sourceIds: string[],
  hint: string,
): ExpeditionTask {
  return {
    ...taskBase(prompt, explanation, sourceIds, hint),
    type: "order-places",
    places: places.map(([id, countryId, label]) => ({ id, countryId, label })),
    answerOrder,
  };
}
type StopInput = {
  id: string;
  countryId: string;
  title: string;
  story: string;
  latitude: number;
  longitude: number;
  routeDescription: string;
  task: ExpeditionTask;
};
export function stops(inputs: StopInput[]): Expedition["stops"] {
  return inputs.map((stop, index) => ({
    id: stop.id,
    countryId: stop.countryId,
    title: stop.title,
    story: stop.story,
    locationLabel: stop.title,
    routeDescription: stop.routeDescription,
    camera: {
      latitude: stop.latitude,
      longitude: stop.longitude,
      distance: 6.5,
    },
    ...(index ? { routeFromStopId: inputs[index - 1].id } : {}),
    task: stop.task,
  }));
}
export function pack(
  metadata: Pick<
    Expedition,
    | "id"
    | "title"
    | "learningObjective"
    | "topic"
    | "difficulty"
    | "durationMinutes"
    | "stamp"
  > & { review?: Expedition["review"] },
  sources: Expedition["sources"],
  route: Expedition["stops"],
): Expedition {
  return {
    ...metadata,
    schemaVersion: 1,
    contentVersion: 2,
    locale: "en",
    review: metadata.review ?? { status: "draft" },
    sources,
    prerequisiteIds: [],
    scoringVersion: 1,
    completionRule: "all-stops",
    offlineAssets: [],
    stops: route,
  };
}
