import { Compass } from "lucide-react";
import type { Expedition } from "@/lib/expeditions/contracts";

const drawings = {
  landmark: (
    <>
      <path d="M16 46h32v-8h-8V28h-4v-8h-8v8h-4v10h-8Z" />
      {[
        [32, 8],
        [50, 15],
        [56, 32],
        [44, 54],
        [20, 54],
        [8, 32],
        [14, 15],
      ].map(([x, y], index) => (
        <circle key={index} cx={x} cy={y} r="2" />
      ))}
    </>
  ),
  capital: (
    <>
      <path d="M32 8 53 20v24L32 56 11 44V20Z" />
      {[
        [32, 8],
        [53, 20],
        [53, 44],
        [32, 56],
        [11, 44],
        [11, 20],
      ].map(([x, y], index) => (
        <circle key={index} cx={x} cy={y} r="3" />
      ))}
      <path d="m32 24 8 8-8 8-8-8Z" />
    </>
  ),
  border: (
    <>
      <path d="M4 20h16v24H4ZM20 16h24v32H20ZM44 20h16v24H44Z" />
      <path d="m32 23 9 9-9 9-9-9Z" />
    </>
  ),
  climate: (
    <>
      <path d="M8 16h48M8 24h48M8 32h48M8 40h48M8 48h48" />
      <path d="m18 52 14-40 16 40Z" />
    </>
  ),
  time: (
    <>
      <path d="M32 4v6M54 18l-5 3M54 46l-5-3M32 60v-6M10 46l5-3M10 18l5 3" />
      <circle cx="32" cy="32" r="18" />
      <path d="M32 20v12l10 6" />
    </>
  ),
};
/** One authored concept mark for results and both local Passport namespaces. */
export function PassportStamp({
  mark,
  size = 24,
}: {
  mark?: Expedition["stamp"]["mark"];
  size?: 24 | 64;
}) {
  if (!mark)
    return <Compass size={size} strokeWidth={1.5} aria-hidden="true" />;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      data-stamp-mark={mark}
    >
      {drawings[mark]}
    </svg>
  );
}
