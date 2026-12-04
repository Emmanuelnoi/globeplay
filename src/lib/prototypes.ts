/**
 * World Missions, Find Me on Earth and Border Dash are unfinished playtests.
 * They are off unless the build opts in, so a production deploy that sets
 * nothing never exposes them. Both values are inlined at build time.
 */
export function prototypesEnabled(): boolean {
  return (
    process.env.NEXT_PUBLIC_GLOBEPLAY_PROTOTYPES === "1" ||
    process.env.NODE_ENV === "development"
  );
}
