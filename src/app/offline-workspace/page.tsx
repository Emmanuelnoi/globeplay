import type { Metadata } from "next";
import { GlobeWorkspace } from "@/components/workspace/globe-workspace";

// Anonymous, build-time shell only. Never cache personalized workspace HTML.
export const dynamic = "force-static";
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function OfflineWorkspace() {
  return <GlobeWorkspace initialMode="explore" />;
}
