"use client";

import { useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import {
  Info,
  Gamepad2,
  Trophy,
  Database,
  Route,
  CalendarDays,
  RotateCcw,
} from "lucide-react";
import { Icon } from "@/components/ui/icon";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { LocalProgressStatus } from "./local-progress-status";
import { LocalRecoveryTools } from "./local-recovery-tools";
import { useExpeditionRouteStore } from "@/stores/expedition-route-store";
import { useQuizStore } from "@/stores/quiz-store";

const ExpeditionSources = dynamic(
  () =>
    import("../expeditions/expedition-sources").then(
      (module) => module.ExpeditionSources,
    ),
  { loading: () => <p role="status">Loading sources…</p> },
);

const topics = [
  { id: "play", label: "Play", icon: Gamepad2 },
  { id: "rankings", label: "Rankings", icon: Trophy },
  { id: "data", label: "Data & offline", icon: Database },
  { id: "sources", label: "Sources", icon: Database },
] as const;
export function WorkspaceAbout() {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<(typeof topics)[number]["id"]>("play");
  const session = useQuizStore((state) => state.session);
  const pendingJourney = useExpeditionRouteStore((state) => state.unsaved);
  const activeQuiz = Boolean(
    session && !["completed", "stopped"].includes(session.status),
  );
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button
          type="button"
          className="navigation-item workspace-about-trigger"
          aria-label="About GlobePlay"
        >
          <Icon icon={Info} size={20} />
          <span className="navigation-item__label">About</span>
        </button>
      </DialogTrigger>
      <DialogContent className="workspace-about-dialog">
        <header className="about-header">
          <DialogTitle>About GlobePlay</DialogTitle>
          <DialogDescription>
            A quick guide to play, your progress, and the data behind the globe.
          </DialogDescription>
        </header>
        <div className="about-tabs" role="tablist" aria-label="About topics">
          {topics.map(({ id, label, icon }) => (
            <button
              key={id}
              id={`about-tab-${id}`}
              type="button"
              role="tab"
              aria-selected={tab === id}
              aria-controls={`about-panel-${id}`}
              tabIndex={tab === id ? 0 : -1}
              onClick={() => setTab(id)}
              onKeyDown={(event) => {
                const index = topics.findIndex((topic) => topic.id === id);
                const next =
                  event.key === "ArrowRight"
                    ? (index + 1) % topics.length
                    : event.key === "ArrowLeft"
                      ? (index + topics.length - 1) % topics.length
                      : event.key === "Home"
                        ? 0
                        : event.key === "End"
                          ? topics.length - 1
                          : -1;
                if (next < 0) return;
                event.preventDefault();
                setTab(topics[next].id);
                document
                  .getElementById(`about-tab-${topics[next].id}`)
                  ?.focus();
              }}
            >
              <Icon icon={icon} size={16} />
              {label}
            </button>
          ))}
        </div>
        <div
          className="about-content"
          role="tabpanel"
          id={`about-panel-${tab}`}
          aria-labelledby={`about-tab-${tab}`}
          tabIndex={0}
        >
          {tab === "play" ? (
            <>
              <p className="about-intro">
                Learn at your own pace. Your local games do not require an
                account.
              </p>
              <div className="about-play-grid">
                <section className="about-topic-card">
                  <h3>
                    <Icon icon={Gamepad2} />
                    Quiz Arcade
                  </h3>
                  <ul>
                    <li>
                      Choose country locations, capitals, flags, or country
                      facts.
                    </li>
                    <li>
                      Set your difficulty and question count, then confirm each
                      answer.
                    </li>
                    <li>
                      Hidden tabs pause the quiz. Auto-next moves on 2 seconds
                      after a correct answer. Missed answers wait for you.
                    </li>
                    <li>
                      Practice runs are separate from personal bests and
                      rankings.
                    </li>
                  </ul>
                </section>
                <section className="about-topic-card">
                  <h3>
                    <Icon icon={Route} />
                    World Expeditions
                  </h3>
                  <ul>
                    <li>
                      Try each challenge using the globe or answer controls,
                      then discover the landmark story after confirming.
                      Optional hints help when you are unsure.
                    </li>
                    <li>
                      Finish a journey to collect its passport stamp. Sources
                      are in the Sources tab.
                    </li>
                    <li>
                      Correct answers earn the task’s displayed points. Each
                      hint reduces possible points once.
                    </li>
                    <li>
                      Incorrect answers advance after an explanation. There is
                      no timer.
                    </li>
                  </ul>
                </section>
                <section className="about-topic-card">
                  <h3>
                    <Icon icon={CalendarDays} />
                    Daily World Challenge
                  </h3>
                  <ul>
                    <li>
                      Three stages, with 100 points for each correct answer.
                    </li>
                    <li>
                      Each hint costs 20 points once. Incorrect answers still
                      advance.
                    </li>
                    <li>
                      Local results stay separate from competitive submissions.
                    </li>
                  </ul>
                </section>
                <section className="about-topic-card">
                  <h3>
                    <Icon icon={RotateCcw} />
                    Reload recovery
                  </h3>
                  <ul>
                    <li>Resume an unfinished quiz from Quiz Arcade.</li>
                    <li>
                      Recovery pauses at the last saved checkpoint. Up to 5
                      seconds of active time may be lost.
                    </li>
                    <li>Resuming takes over that saved run from other tabs.</li>
                  </ul>
                </section>
              </div>
            </>
          ) : tab === "sources" ? (
            <ExpeditionSources />
          ) : tab === "rankings" ? (
            <>
              <section className="about-topic-card">
                <h3>How rankings work</h3>
                <p>
                  Ranked play is optional. Reading public rankings does not
                  require signing in.
                </p>
                <dl className="about-facts">
                  <div>
                    <dt>To compete</dt>
                    <dd>
                      Sign in, connect online, and explicitly choose ranked
                      play. The ranked service must be enabled.
                    </dd>
                  </div>
                  <div>
                    <dt>Quiz format</dt>
                    <dd>
                      Medium difficulty, 10 questions. Ranked Daily has three
                      stages.
                    </dd>
                  </div>
                  <div>
                    <dt>Your result</dt>
                    <dd>
                      Only accepted server-issued results appear. Your best
                      result counts for each mode and UTC period: daily, weekly,
                      monthly, or all-time.
                    </dd>
                  </div>
                  <div>
                    <dt>Score order</dt>
                    <dd>
                      Higher score, then more correct answers, then shorter
                      server time. Identical values share a rank.
                    </dd>
                  </div>
                  <div>
                    <dt>Public names</dt>
                    <dd>
                      Assigned pseudonyms, separate from your profile name.
                    </dd>
                  </div>
                </dl>
                <p className="about-note">
                  Practice, offline results, and imported history are not
                  automatically uploaded or ranked.
                </p>
                <Button
                  disabled={activeQuiz || pendingJourney}
                  onClick={() => {
                    const url = new URL(window.location.href);
                    url.searchParams.set("ranked", "quiz");
                    window.history.replaceState(null, "", url);
                    setOpen(false);
                    window.dispatchEvent(new Event("globeplay:open-quiz"));
                    window.dispatchEvent(
                      new Event("globeplay:open-ranked-quiz"),
                    );
                  }}
                >
                  Explore optional ranked quiz
                </Button>
                {activeQuiz || pendingJourney ? (
                  <p>
                    Save your journey and finish or stop any current quiz before
                    starting ranked play.
                  </p>
                ) : null}
              </section>
            </>
          ) : (
            <>
              <section className="about-topic-card">
                <h3>On this device</h3>
                <p>
                  Local progress stays here unless you choose to enable account
                  sync.
                </p>
                <LocalProgressStatus />
                <LocalRecoveryTools />
              </section>
              <section className="about-topic-card">
                <details className="comparison-indicator-details">
                  <summary>About data</summary>
                  <p className="about-note">
                    October 2025 snapshot · mixed source years.
                  </p>
                  <p>
                    Packaged catalog, not live data. Coverage and source years
                    vary; some indicators are estimates. Missing data does not
                    mean zero. Chart bars start at zero and scale to the highest
                    compared value.
                  </p>
                  <dl className="about-facts">
                    <div>
                      <dt>Population</dt>
                      <dd>Number of people.</dd>
                    </div>
                    <div>
                      <dt>GDP per person</dt>
                      <dd>Economic output per person, not personal income.</dd>
                    </div>
                    <div>
                      <dt>HDI</dt>
                      <dd>
                        HDI combines health, education, and standard of living
                        on a 0–1 scale.
                      </dd>
                    </div>
                    <div>
                      <dt>Life expectancy</dt>
                      <dd>Expected lifespan, measured in years.</dd>
                    </div>
                    <div>
                      <dt>Happiness</dt>
                      <dd>Reported life evaluation on a 0–10 scale.</dd>
                    </div>
                  </dl>
                </details>
              </section>
            </>
          )}
        </div>
        <nav className="dialog-links about-footer" aria-label="About links">
          <Link href="/privacy">Privacy</Link>
          <Link href="/terms">Terms</Link>
          <Link href="/accessibility">Accessibility</Link>
        </nav>
      </DialogContent>
    </Dialog>
  );
}
