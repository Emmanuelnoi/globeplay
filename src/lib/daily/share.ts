import type { DailyChallenge } from "./challenge";
import { restoreDailyJourney, type DailyJourney } from "./journey";

/** Explicit-user-action export only. No targets, answers, sources, identity or clock. */
export function dailyResultText(
  challenge: DailyChallenge,
  journey: DailyJourney,
): string {
  const result = verifiedResult(challenge, journey);
  return [
    "GlobePlay Daily World Challenge",
    `${challenge.date} UTC`,
    `Content ${challenge.contentVersion} · generator ${challenge.generatorVersion} · scoring ${challenge.scoringVersion}`,
    `Score ${result.score}/300 · correct ${result.correctAnswers}/3 · hints ${result.hintsUsed}`,
    "Local result. Not a ranked score.",
  ].join("\n");
}

function verifiedResult(challenge: DailyChallenge, journey: DailyJourney) {
  const restored = restoreDailyJourney(
    challenge,
    journey.checkpoint.owner,
    journey.checkpoint,
  );
  if (
    restored.status !== "ready" ||
    restored.journey.checkpoint.phase !== "complete"
  )
    throw new Error("Finish the daily challenge before exporting");
  return restored.journey.result;
}

/** Code-native image card; no remote renderer, country answers or identifiers. */
export function dailyResultCard(
  challenge: DailyChallenge,
  journey: DailyJourney,
): string {
  const result = verifiedResult(challenge, journey);
  // Every interpolated value is a canonical date, fixed version or recomputed
  // integer. No free-form answers/profile strings enter SVG markup.
  return `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="480" viewBox="0 0 800 480" role="img" aria-labelledby="title description">
<title id="title">GlobePlay Daily World Challenge result</title>
<desc id="description">${challenge.date} UTC. Score ${result.score} out of 300. ${result.correctAnswers} correct out of 3. ${result.hintsUsed} hints. Local result, not a ranked score.</desc>
<rect width="800" height="480" rx="12" fill="#020617"/>
<rect x="24" y="24" width="752" height="432" rx="12" fill="#071127" stroke="#20345c"/>
<g fill="none" stroke="#4b8dff" stroke-width="2"><circle cx="696" cy="102" r="36"/><ellipse cx="696" cy="102" rx="15" ry="36"/><path d="M660 102h72"/></g>
<g font-family="Manrope, system-ui, sans-serif">
<text x="56" y="84" fill="#79a9ff" font-size="16" letter-spacing="3">GLOBEPLAY</text>
<text x="56" y="132" fill="#f5f7ff" font-size="30">Daily World Challenge</text>
<text x="56" y="169" fill="#a8b4cc" font-size="20">${challenge.date} UTC</text>
<text x="56" y="266" fill="#f5f7ff" font-size="72">${result.score}<tspan font-size="28" fill="#a8b4cc"> / 300</tspan></text>
<text x="56" y="315" fill="#a8b4cc" font-size="23">${result.correctAnswers} / 3 correct · ${result.hintsUsed} hints</text>
<path d="M56 346h688" stroke="#20345c"/>
<text x="56" y="385" fill="#f5f7ff" font-size="18">Local result. Not a ranked score.</text>
<text x="56" y="419" fill="#a8b4cc" font-size="15">Content ${challenge.contentVersion} · generator ${challenge.generatorVersion} · scoring ${challenge.scoringVersion}</text>
</g></svg>`;
}
