"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Compass } from "lucide-react";
import { Button } from "@/components/ui/button";
import { WorkbenchHeader } from "@/components/workspace/workbench-header";
import { WorkbenchActions } from "@/components/workspace/workbench-actions";
import {
  getCountryById,
  searchCountries,
} from "@/lib/countries/country-catalog";
import { useExpeditionRouteStore } from "@/stores/expedition-route-store";
import {
  mysteries,
  borderGraph,
  borderPuzzles,
  borderSources,
} from "@/lib/earth-games/content";
import {
  newMystery,
  mysteryGuess,
  mysteryHint,
  mysteryNext,
  mysteryScore,
  newBorder,
  borderMove,
  borderUndo,
  borderHint,
  shortestPath,
  borderComplete,
  parseMystery,
  parseBorder,
} from "@/lib/earth-games/model";
import { useLocalSession } from "./use-local-session";
import "./earth-games.css";

const countryName = (id: string) => getCountryById(id)?.name ?? id;
const EMPTY: readonly string[] = [];

function Scene({
  ids = EMPTY,
  picking,
  scope,
}: {
  ids?: readonly string[];
  picking: boolean;
  scope: string;
}) {
  const lease = useRef(Symbol("earth-game"));
  const key = [...new Set(ids)].join(",");
  useEffect(() => {
    const token = lease.current;
    useExpeditionRouteStore.getState().claimRoute(token);
    return () => {
      const store = useExpeditionRouteStore.getState();
      store.releaseRoute(token);
      store.setPicking(false);
      store.setCandidate(null);
    };
  }, []);
  useEffect(() => {
    const store = useExpeditionRouteStore.getState();
    store.setPicking(picking);
    store.setCandidate(null);
    const countries = key
      ? key
          .split(",")
          .map(getCountryById)
          .filter((country) => !!country)
      : [];
    const stops = countries.map((country, index) => ({
      id: `${index}:${country.id}`,
      latitude: country.latitude,
      longitude: country.longitude,
    }));
    store.publishRoute(
      lease.current,
      stops.length
        ? {
            scope,
            stops,
            legs: stops.slice(1).map((stop, index) => ({
              fromId: stops[index].id,
              toId: stop.id,
            })),
            currentStopId: stops.at(-1)!.id,
            progress: { current: stops.length, total: stops.length },
            focusOnChange: true,
          }
        : null,
    );
  }, [key, picking, scope]);
  return null;
}

function CountryPicker({
  selected,
  onSelect,
  disabled = false,
}: {
  selected: string;
  onSelect: (id: string) => void;
  disabled?: boolean;
}) {
  const [query, setQuery] = useState("");
  const results = query.trim() ? searchCountries(query, 8) : [];
  useEffect(() => {
    const select = (event: Event) => {
      const id = (event as CustomEvent<{ countryId: string }>).detail
        ?.countryId;
      if (!disabled && id && getCountryById(id)) onSelect(id);
    };
    window.addEventListener("globeplay:expedition-country-selected", select);
    return () =>
      window.removeEventListener(
        "globeplay:expedition-country-selected",
        select,
      );
  }, [onSelect, disabled]);
  const choose = (id: string) => {
    onSelect(id);
    useExpeditionRouteStore.getState().setCandidate(id);
  };
  return (
    <div className="earth-country-picker">
      <label htmlFor="earth-country-search">Find a country</label>
      <input
        id="earth-country-search"
        type="search"
        autoComplete="off"
        value={query}
        disabled={disabled}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Search instead of using the globe"
      />
      <ul aria-label="Country choices">
        {results.map((country) => (
          <li key={country.id}>
            <Button
              disabled={disabled}
              aria-pressed={selected === country.id}
              onClick={() => choose(country.id)}
            >
              {country.name}
            </Button>
          </li>
        ))}
      </ul>
      {query.trim() && !results.length ? (
        <p role="status">No matching countries.</p>
      ) : null}
      <p role="status">
        {selected
          ? `Selected: ${countryName(selected)}`
          : "Select on the globe or search, then lock your choice."}
      </p>
    </div>
  );
}

function Sources({
  sources,
}: {
  sources: readonly { title: string; url: string }[];
}) {
  return (
    <details>
      <summary>Explore the sources</summary>
      <ul>
        {sources.map((source) => (
          <li key={source.url}>
            <a href={source.url} target="_blank" rel="noreferrer">
              {source.title}
            </a>
          </li>
        ))}
      </ul>
    </details>
  );
}

function FocusHeading({
  children,
  marker,
}: {
  children: ReactNode;
  marker: string;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    const body = heading.current?.closest(".learning-dock-body");
    if (body) body.scrollTop = 0;
    heading.current?.focus({ preventScroll: true });
  }, [marker]);
  return (
    <h3 tabIndex={-1} ref={heading}>
      {children}
    </h3>
  );
}

function Frame({
  title,
  onBack,
  busy,
  children,
}: {
  title: string;
  onBack: () => void;
  busy: boolean;
  children: ReactNode;
}) {
  const [collapsed, setCollapsed] = useState(false);
  return (
    <section
      className={`mode-workbench learning-dock compact-workbench earth-games-workbench${collapsed ? " mode-workbench--collapsed" : ""}`}
      aria-labelledby="workbench-title"
      data-mode="expeditions"
      data-collapsed={collapsed}
    >
      <WorkbenchHeader
        title={title}
        icon={Compass}
        collapsed={collapsed}
        onToggle={() => setCollapsed(!collapsed)}
        detailsId="earth-game-body"
        actions={
          <Button
            variant="ghost"
            disabled={busy}
            onClick={onBack}
            aria-label="Back to expeditions"
          >
            Back
          </Button>
        }
      />
      <div
        id="earth-game-body"
        className="learning-dock-body earth-game-body"
        hidden={collapsed}
      >
        {children}
      </div>
    </section>
  );
}

export function EarthGamesWorkbench({
  game,
  owner,
  onBack,
}: {
  game: "mystery" | "borders";
  owner: string;
  onBack: () => void;
}) {
  return game === "mystery" ? (
    <MysteryGame owner={owner} onBack={onBack} />
  ) : (
    <BorderGame owner={owner} onBack={onBack} />
  );
}

function MysteryGame({ owner, onBack }: { owner: string; onBack: () => void }) {
  const storage = useLocalSession(
    `globeplay:earth-games:v1:${owner}:mystery`,
    parseMystery,
  );
  const session = storage.value;
  const [selected, setSelected] = useState("");
  const [revisit, setRevisit] = useState<number | null>(null);
  const [revisitAnswer, setRevisitAnswer] = useState<string | null>(null);
  const disabled = storage.dirty || storage.blocked;
  const round = session ? mysteries[session.index] : null;
  const reveal = session?.phase === "reveal";
  const attempt = session?.attempts[session.index];
  const revisitRound = revisit === null ? null : mysteries[revisit];
  const sceneIds =
    revisitRound && revisitAnswer
      ? [revisitAnswer, revisitRound.countryId]
      : round && reveal && attempt
        ? [attempt.countryId, round.countryId]
        : EMPTY;
  const picking =
    !disabled &&
    (Boolean(session?.phase === "answering") ||
      Boolean(revisitRound && !revisitAnswer));
  const next = () => {
    if (!session) return;
    setSelected("");
    storage.save(mysteryNext(session));
  };
  return (
    <Frame title="Find Me on Earth" busy={storage.dirty} onBack={onBack}>
      <Scene
        ids={sceneIds}
        picking={picking}
        scope={`earth-mystery:${owner}`}
      />
      <SaveNotice
        {...storage}
        reload={() => {
          setSelected("");
          setRevisit(null);
          setRevisitAnswer(null);
          storage.reload();
        }}
      />
      {storage.blocked ? (
        <Button onClick={() => storage.save(newMystery(), true)}>
          Replace saved game and start
        </Button>
      ) : !session ? (
        <>
          <FocusHeading marker="intro">Where on Earth am I?</FocusHeading>
          <p>
            Five mysteries. Up to three clues each. Explore the globe and lock
            your guess when you are ready.
          </p>
          <p>
            Correct guesses earn 100, 70 or 40 points after one, two or three
            clues. There is no timer. Progress stays on this device.
          </p>
          <WorkbenchActions>
            <Button
              variant="primary"
              onClick={() => storage.save(newMystery())}
            >
              Start mysteries
            </Button>
          </WorkbenchActions>
        </>
      ) : session.phase === "complete" ? (
        <>
          <FocusHeading
            marker={
              revisit === null
                ? "complete"
                : `revisit:${revisit}:${revisitAnswer}`
            }
          >
            {revisitRound ? "A fresh clue" : "Five places discovered"}
          </FocusHeading>
          {revisitRound ? (
            <>
              <p>Unscored revisit. Your original score stays the same.</p>
              <p className="earth-clue">{revisitRound.revisitClue}</p>
              {revisitAnswer ? (
                <>
                  <p>
                    {revisitAnswer === revisitRound.countryId
                      ? "You found it!"
                      : `This was ${countryName(revisitRound.countryId)}.`}
                  </p>
                  <p>{revisitRound.explanation}</p>
                </>
              ) : (
                <CountryPicker selected={selected} onSelect={setSelected} />
              )}
              <WorkbenchActions>
                {!revisitAnswer ? (
                  <Button
                    variant="primary"
                    disabled={!selected}
                    onClick={() => setRevisitAnswer(selected)}
                  >
                    Check revisit
                  </Button>
                ) : null}
                <Button
                  onClick={() => {
                    setRevisit(null);
                    setRevisitAnswer(null);
                    setSelected("");
                  }}
                >
                  Back to discoveries
                </Button>
              </WorkbenchActions>
            </>
          ) : (
            <>
              <p className="earth-score">
                {mysteryScore(session)} / 500 points
              </p>
              <ul className="earth-discoveries">
                {session.attempts.map((answer, index) => (
                  <li key={mysteries[index].id}>
                    <strong>{countryName(mysteries[index].countryId)}</strong>
                    <span>
                      {answer.countryId === mysteries[index].countryId
                        ? `Found after ${answer.clues} clue${answer.clues === 1 ? "" : "s"}`
                        : `Your guess: ${countryName(answer.countryId)}`}
                    </span>
                    <p>{mysteries[index].objective}</p>
                    {answer.countryId !== mysteries[index].countryId ? (
                      <Button
                        onClick={() => {
                          setRevisit(index);
                          setSelected("");
                        }}
                      >
                        Try a fresh clue for mystery {index + 1}
                      </Button>
                    ) : null}
                  </li>
                ))}
              </ul>
              <WorkbenchActions>
                <Button
                  variant="primary"
                  disabled={disabled}
                  onClick={() => {
                    setSelected("");
                    storage.save(newMystery());
                  }}
                >
                  Play again
                </Button>
              </WorkbenchActions>
            </>
          )}
        </>
      ) : round ? (
        <>
          <FocusHeading marker={`${session.index}:${session.phase}`}>
            {reveal
              ? `${attempt?.countryId === round.countryId ? "Found it" : "Location revealed"}: ${countryName(round.countryId)}`
              : `Mystery ${session.index + 1} of ${mysteries.length}`}
          </FocusHeading>
          {reveal ? (
            <>
              <p>{round.explanation}</p>
              <p>
                Your guess: {countryName(attempt?.countryId ?? "")}. The map
                connects your guess with the revealed country.
              </p>
              <details>
                <summary>Review the three clues</summary>
                <ol className="earth-clues">
                  {round.clues.map((clue) => (
                    <li key={clue}>{clue}</li>
                  ))}
                </ol>
              </details>
              <Sources sources={round.sources} />
              <WorkbenchActions>
                <Button variant="primary" disabled={disabled} onClick={next}>
                  {session.index === mysteries.length - 1
                    ? "See discoveries"
                    : "Next mystery"}
                </Button>
              </WorkbenchActions>
            </>
          ) : (
            <>
              <ol className="earth-clues">
                {round.clues.slice(0, session.clues).map((clue, index) => (
                  <li key={clue}>
                    <span>Clue {index + 1}</span>
                    <p>{clue}</p>
                  </li>
                ))}
              </ol>
              <p role="status">
                {session.clues} of 3 clues revealed ·{" "}
                {[100, 70, 40][session.clues - 1]} points available
              </p>
              <CountryPicker
                key={session.index}
                selected={selected}
                onSelect={setSelected}
                disabled={disabled}
              />
              <WorkbenchActions>
                <Button
                  variant="primary"
                  disabled={!selected || disabled}
                  onClick={() => storage.save(mysteryGuess(session, selected))}
                >
                  Lock guess
                </Button>
                <Button
                  disabled={session.clues >= 3 || disabled}
                  onClick={() => storage.save(mysteryHint(session))}
                >
                  Another clue
                </Button>
              </WorkbenchActions>
            </>
          )}
        </>
      ) : null}
    </Frame>
  );
}

function SaveNotice({
  error,
  dirty,
  retry,
  reload,
}: {
  error: string;
  dirty: boolean;
  retry: () => void;
  reload: () => void;
}) {
  return error ? (
    <div role="alert" className="earth-save-error">
      <p>{error}</p>
      {dirty ? <Button onClick={retry}>Retry save</Button> : null}
      <Button onClick={reload}>
        {dirty ? "Discard unsaved move and reload" : "Retry reading saved game"}
      </Button>
    </div>
  ) : null;
}

function BorderGame({ owner, onBack }: { owner: string; onBack: () => void }) {
  const storage = useLocalSession(
    `globeplay:earth-games:v1:${owner}:borders`,
    parseBorder,
  );
  const session = storage.value;
  const [selected, setSelected] = useState("");
  const [message, setMessage] = useState("");
  const [showHint, setShowHint] = useState(false);
  const disabled = storage.dirty || storage.blocked;
  const puzzle = borderPuzzles.find((item) => item.id === session?.puzzleId);
  const complete = session ? borderComplete(session) : false;
  const current = session?.path.at(-1);
  const start = (id: string, replace = false) => {
    setSelected("");
    setMessage("");
    setShowHint(false);
    storage.save(newBorder(id), replace);
  };
  return (
    <Frame title="Border Dash" busy={storage.dirty} onBack={onBack}>
      <Scene
        ids={session?.path}
        picking={Boolean(session && !complete && !disabled)}
        scope={`earth-border:${owner}:${puzzle?.id ?? "intro"}`}
      />
      <SaveNotice
        {...storage}
        reload={() => {
          setSelected("");
          setMessage("");
          setShowHint(false);
          storage.reload();
        }}
      />
      {storage.blocked ? (
        <Button onClick={() => start(borderPuzzles[0].id, true)}>
          Replace saved puzzle and start
        </Button>
      ) : (
        <>
          <FocusHeading marker={`${puzzle?.id ?? "intro"}:${complete}`}>
            {complete
              ? "Route connected!"
              : (puzzle?.title ?? "How will you get there?")}
          </FocusHeading>
          {!session ? (
            <p>
              Connect neighbouring countries to reach the destination. Each move
              must cross a shared land border. Take your time and try different
              routes.
            </p>
          ) : null}
          <details className="earth-puzzle-picker" open={!session}>
            <summary>
              {session ? "Choose a different puzzle" : "Choose a puzzle"}
            </summary>
            <div>
              {borderPuzzles.map((item) => (
                <Button
                  key={item.id}
                  disabled={disabled}
                  onClick={() => start(item.id)}
                >
                  {item.title}
                </Button>
              ))}
            </div>
          </details>
          <details className="earth-board-rules">
            <summary>Countries and rules</summary>
            <p>
              This puzzle uses only these mainland European countries:{" "}
              {Object.keys(borderGraph).map(countryName).join(", ")}. Overseas
              territories and ferry routes are excluded. Lines on the globe
              connect country centres, not actual border crossings.
            </p>
            <Sources sources={borderSources} />
          </details>
          {session && puzzle ? (
            <>
              <p>
                Reach <strong>{countryName(puzzle.goal)}</strong> from{" "}
                {countryName(puzzle.start)} · {session.path.length - 1} moves
              </p>
              <ol className="earth-border-path" aria-label="Your route">
                {session.path.map((id, index) => (
                  <li key={`${index}:${id}`}>{countryName(id)}</li>
                ))}
              </ol>
              {complete ? (
                <>
                  <p>{puzzle.explanation}</p>
                  <p>
                    Your route used {session.path.length - 1} moves. The
                    shortest uses{" "}
                    {shortestPath(puzzle.start, puzzle.goal).length - 1}.
                  </p>
                  <details>
                    <summary>One shortest route</summary>
                    <p>
                      {shortestPath(puzzle.start, puzzle.goal)
                        .map(countryName)
                        .join(" → ")}
                    </p>
                  </details>
                  {session.hintUsed ? (
                    <p>You used a neighbour hint on this puzzle.</p>
                  ) : null}
                </>
              ) : (
                <>
                  <CountryPicker
                    selected={selected}
                    onSelect={setSelected}
                    disabled={disabled}
                  />
                  {showHint && current ? (
                    <p role="status">
                      From {countryName(current)} you can move to:{" "}
                      {borderGraph[current]
                        .filter((id) => !session.path.includes(id))
                        .map(countryName)
                        .join(", ") ||
                        "No unvisited neighbours. Undo a move to try another route"}
                      .
                    </p>
                  ) : null}
                </>
              )}
              <p role="status">{message}</p>
              <WorkbenchActions>
                {complete ? (
                  <Button
                    variant="primary"
                    disabled={disabled}
                    onClick={() => start(puzzle.id)}
                  >
                    Try this route again
                  </Button>
                ) : (
                  <Button
                    variant="primary"
                    disabled={!selected || disabled}
                    onClick={() => {
                      const result = borderMove(session, selected);
                      setMessage(result.message);
                      if (result.state !== session) {
                        storage.save(result.state);
                        setSelected("");
                        setShowHint(false);
                      }
                    }}
                  >
                    Add country
                  </Button>
                )}
                <Button
                  disabled={session.path.length < 2 || disabled}
                  onClick={() => {
                    storage.save(borderUndo(session));
                    setMessage("");
                    setSelected("");
                    setShowHint(false);
                  }}
                >
                  Undo move
                </Button>
                {!complete ? (
                  <>
                    <Button
                      disabled={disabled}
                      onClick={() => {
                        storage.save(borderHint(session));
                        setShowHint(true);
                      }}
                    >
                      Show neighbours
                    </Button>
                    <Button
                      disabled={disabled}
                      onClick={() => start(puzzle.id)}
                    >
                      Restart puzzle
                    </Button>
                  </>
                ) : null}
              </WorkbenchActions>
            </>
          ) : null}
        </>
      )}
    </Frame>
  );
}
