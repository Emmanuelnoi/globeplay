import type { Metadata } from "next";
import { Compass, Sparkles } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";

export const metadata: Metadata = {
  title: "Component Lab",
  robots: { index: false, follow: false },
};

export default function ComponentLabPage() {
  return (
    <main className="component-lab">
      <section className="component-lab__inner">
        <p className="eyebrow">Internal / Component harness</p>
        <h1>Orbital Field Console</h1>
        <p>
          A lightweight rendered harness for reviewing shared tokens and
          primitive states without adding a separate Storybook runtime.
        </p>
        <div className="component-lab__row">
          <Button variant="primary">
            <Icon icon={Sparkles} /> Primary action
          </Button>
          <Button>
            <Icon icon={Compass} /> Secondary action
          </Button>
          <Button variant="ghost">Ghost action</Button>
          <Button disabled>Disabled action</Button>
        </div>
      </section>
    </main>
  );
}
