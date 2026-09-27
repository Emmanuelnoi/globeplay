import { GlobeWorkspace } from "@/components/workspace/globe-workspace";
import { parseWorkspaceMode } from "@/stores/workspace-store";

interface HomePageProps {
  searchParams: Promise<{ mode?: string | string[] }>;
}

export default async function Home({ searchParams }: HomePageProps) {
  const parameters = await searchParams;
  const requestedMode = Array.isArray(parameters.mode)
    ? parameters.mode[0]
    : parameters.mode;

  return <GlobeWorkspace initialMode={parseWorkspaceMode(requestedMode)} />;
}
