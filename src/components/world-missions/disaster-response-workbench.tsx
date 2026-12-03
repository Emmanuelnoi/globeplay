"use client";

import { useEffect, useRef, useState } from "react";
import { Compass, Helicopter, Ship, Truck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { WorkbenchHeader } from "@/components/workspace/workbench-header";
import { WorkbenchActions } from "@/components/workspace/workbench-actions";
import {
  advanceMission,
  communities,
  communityIds,
  forecast,
  newMission,
  parseMission,
  planDispatch,
  summarizeMission,
  totalNeed,
  turnLimit,
  vehicleNames,
  vehicles,
  type CommunityId,
  type Vehicle,
} from "@/lib/world-missions/disaster-response";
import { useLocalSession } from "../earth-games/use-local-session";
import { MissionMap } from "./mission-map";

const vehicleIcons = { boat: Ship, truck: Truck, helicopter: Helicopter };
const initialMission = newMission();

export function DisasterResponseWorkbench({
  owner,
  onBack,
}: {
  owner: string;
  onBack: () => void;
}) {
  const storage = useLocalSession(
    `globeplay:world-missions:v1:${owner}:disaster`,
    parseMission,
  );
  const [collapsed, setCollapsed] = useState(false);
  const [destination, setDestination] = useState<CommunityId | null>(null);
  const [vehicle, setVehicle] = useState<Vehicle | null>(null);
  const [confirmRestart, setConfirmRestart] = useState(false);
  const phaseHeading = useRef<HTMLHeadingElement>(null);
  const mission = storage.value;
  const progress = summarizeMission(mission ?? initialMission);
  const blocked = storage.blocked || storage.dirty;
  const phase = progress.finished
    ? "finished"
    : mission
      ? "playing"
      : "briefing";
  const plan =
    destination && vehicle
      ? planDispatch(progress, destination, vehicle)
      : null;
  const latest = progress.history.at(-1);
  const lastDispatch = progress.history.findLast(
    (entry) => entry.kind === "dispatch",
  );

  useEffect(() => {
    if (collapsed) return;
    const heading = phaseHeading.current;
    const body = heading?.closest(".learning-dock-body");
    if (body) body.scrollTop = 0;
    heading?.focus({ preventScroll: true });
  }, [phase, collapsed, progress.turn]);

  function selectDestination(id: CommunityId) {
    setDestination(id);
    if (vehicle && planDispatch(progress, id, vehicle).blocked)
      setVehicle(null);
  }

  function start(replace = false) {
    setDestination(null);
    setVehicle(null);
    setConfirmRestart(false);
    storage.save(newMission(), replace);
  }

  function advance(action: Parameters<typeof advanceMission>[1]) {
    if (!mission || blocked) return;
    const next = advanceMission(mission, action);
    if (next === mission) return;
    const updated = summarizeMission(next);
    if (
      destination &&
      updated.delivered[destination] === communities[destination].need
    ) {
      setDestination(null);
      setVehicle(null);
    } else if (
      destination &&
      vehicle &&
      planDispatch(updated, destination, vehicle).blocked
    ) {
      setVehicle(null);
    }
    setConfirmRestart(false);
    storage.save(next);
  }

  function reload() {
    setDestination(null);
    setVehicle(null);
    setConfirmRestart(false);
    storage.reload();
  }

  return (
    <section
      className={`mode-workbench learning-dock compact-workbench mission-workbench${collapsed ? " mode-workbench--collapsed" : ""}`}
      aria-labelledby="workbench-title"
      data-mode="expeditions"
      data-collapsed={collapsed}
    >
      <WorkbenchHeader
        icon={Compass}
        title="World Missions"
        detailsId="disaster-response-details"
        collapsed={collapsed}
        onToggle={() => setCollapsed(!collapsed)}
        actions={
          <Button
            variant="ghost"
            aria-label="Back to expeditions"
            disabled={storage.dirty}
            onClick={onBack}
          >
            Back
          </Button>
        }
      />
      <div
        id="disaster-response-details"
        className="learning-dock-body mission-body"
        hidden={collapsed}
      >
        <div className="mission-brief">
          <div>
            <h3 ref={phaseHeading} tabIndex={-1}>
              {phase === "finished"
                ? progress.success
                  ? "All communities supplied"
                  : "Dispatch window closed"
                : "Disaster Response"}
            </h3>
            {phase === "briefing" ? (
              <p>
                A storm has cut off three communities in Alder Bay. Use trucks,
                boats and helicopters to deliver their emergency kits before the
                fifth turn ends.
              </p>
            ) : phase === "finished" ? (
              <p>
                {
                  communityIds.filter(
                    (id) => progress.delivered[id] === communities[id].need,
                  ).length
                }{" "}
                of 3 communities fully supplied.{" "}
                {totalNeed - progress.totalDelivered} kits still needed.
              </p>
            ) : (
              <p>
                Check the forecast and choose a route. Each vehicle can make two
                trips.
              </p>
            )}
          </div>
          {mission ? (
            <div className="mission-metrics">
              <span>
                {progress.turn
                  ? `Turn ${progress.turn} of ${turnLimit}`
                  : `${progress.history.length} of ${turnLimit} turns used`}
              </span>
              <strong>
                {progress.totalDelivered} / {totalNeed} kits delivered
              </strong>
            </div>
          ) : null}
        </div>
        {storage.error ? (
          <div className="mission-save-error" role="alert">
            <p>{storage.error}</p>
            <div className="mission-recovery-controls">
              {storage.dirty ? (
                <Button onClick={storage.retry}>Retry save</Button>
              ) : null}
              <Button onClick={reload}>
                {storage.dirty
                  ? "Discard unsaved move and reload"
                  : "Reload saved mission"}
              </Button>
            </div>
          </div>
        ) : null}
        <p className="mission-update" role="status">
          {latest?.kind === "dispatch"
            ? `Turn ${latest.turn}. ${vehicleNames[latest.vehicle]} delivered ${latest.kits} ${latest.kits === 1 ? "kit" : "kits"} to ${communities[latest.destination].name}. ${latest.route.notes}`
            : latest?.kind === "wait"
              ? `Turn ${latest.turn}. Waited for conditions to change.`
              : ""}
        </p>
        <div className="mission-console">
          <MissionMap
            delivered={progress.delivered}
            selected={phase === "playing" ? destination : null}
            last={lastDispatch ?? null}
            planned={
              destination && vehicle && plan && !plan.blocked
                ? { destination, vehicle }
                : null
            }
          />
          <div className="mission-decisions">
            {progress.turn && phase === "playing" ? (
              <>
                <div className="mission-forecast">
                  <h4>{forecast[progress.turn].title}</h4>
                  <p>{forecast[progress.turn].notes}</p>
                  {progress.turn < turnLimit ? (
                    <details>
                      <summary>Upcoming forecast</summary>
                      <ol start={progress.turn + 1}>
                        {Object.values(forecast)
                          .slice(progress.turn)
                          .map((weather) => (
                            <li key={weather.title}>
                              <strong>{weather.title}</strong>
                              <p>{weather.notes}</p>
                            </li>
                          ))}
                      </ol>
                    </details>
                  ) : null}
                </div>
                <fieldset
                  className="mission-choices"
                  disabled={blocked || confirmRestart}
                >
                  <legend>Choose a community</legend>
                  {communityIds.map((id) => (
                    <label
                      className="mission-choice"
                      key={id}
                      data-selected={destination === id}
                    >
                      <input
                        type="radio"
                        name="mission-destination"
                        checked={destination === id}
                        disabled={
                          progress.delivered[id] === communities[id].need
                        }
                        onChange={() => selectDestination(id)}
                      />
                      <span>
                        <strong>{communities[id].name}</strong>
                        <small>{communities[id].terrain}</small>
                      </span>
                      <span className="mission-choice-value">
                        {progress.delivered[id]} / {communities[id].need} kits
                      </span>
                    </label>
                  ))}
                </fieldset>
                {destination ? (
                  <fieldset
                    className="mission-choices"
                    disabled={blocked || confirmRestart}
                  >
                    <legend>Choose a vehicle</legend>
                    {vehicles.map((id) => {
                      const candidate = planDispatch(progress, destination, id);
                      const Icon = vehicleIcons[id];
                      const { route } = candidate;
                      return (
                        <label
                          className="mission-choice"
                          key={id}
                          data-selected={vehicle === id}
                        >
                          <input
                            type="radio"
                            name="mission-vehicle"
                            checked={vehicle === id}
                            disabled={Boolean(candidate.blocked)}
                            onChange={() => setVehicle(id)}
                          />
                          <Icon size={16} aria-hidden="true" />
                          <span>
                            <strong>{vehicleNames[id]}</strong>
                            <small>
                              {candidate.blocked ||
                                `${route?.name} · ${route?.distance} km · ${candidate.kits} kits`}
                            </small>
                          </span>
                          <span className="mission-choice-value">
                            {progress.sorties[id]} left
                          </span>
                        </label>
                      );
                    })}
                  </fieldset>
                ) : (
                  <p>Select a community to compare its routes and payloads.</p>
                )}
                {plan?.route && !plan.blocked ? (
                  <p className="mission-plan">{plan.route.notes}</p>
                ) : null}
                <p className="mission-wait-help">
                  Waiting uses one turn and preserves your vehicles.
                </p>
              </>
            ) : (
              <div className="mission-community-summary">
                <h4>
                  {phase === "finished" ? "Supply report" : "Community needs"}
                </h4>
                <ul>
                  {communityIds.map((id) => (
                    <li key={id}>
                      <span>
                        <strong>{communities[id].name}</strong>
                        <small>{communities[id].terrain}</small>
                      </span>
                      <span className="mission-choice-value">
                        {phase === "finished"
                          ? progress.delivered[id] === communities[id].need
                            ? "Fully supplied"
                            : `${communities[id].need - progress.delivered[id]} kits needed`
                          : `${communities[id].need} kits`}
                      </span>
                    </li>
                  ))}
                </ul>
                {phase === "briefing" ? (
                  <p>
                    One dispatch per turn. Compare terrain, weather and payload
                    before sending supplies.
                  </p>
                ) : null}
              </div>
            )}
          </div>
        </div>
        {progress.history.length ? (
          <details
            className="mission-history"
            open={phase === "finished" || undefined}
          >
            <summary>Dispatch log</summary>
            <ol>
              {progress.history.map((entry) => (
                <li key={entry.turn}>
                  <strong>
                    {entry.kind === "wait"
                      ? "Waited"
                      : `${vehicleNames[entry.vehicle]} to ${communities[entry.destination].name}`}
                  </strong>
                  <p>
                    {entry.kind === "wait"
                      ? forecast[entry.turn].title
                      : `${entry.kits} ${entry.kits === 1 ? "kit" : "kits"} via ${entry.route.name.toLowerCase()}, ${entry.route.distance} km.`}
                  </p>
                </li>
              ))}
            </ol>
          </details>
        ) : null}
        {phase === "playing" ? (
          confirmRestart ? (
            <div className="mission-recovery-controls">
              <p>Restarting clears the deliveries in this attempt.</p>
              <Button
                variant="ghost"
                autoFocus
                onClick={() => setConfirmRestart(false)}
              >
                Keep playing
              </Button>
              <Button onClick={() => start()}>Confirm restart</Button>
            </div>
          ) : (
            <Button
              variant="ghost"
              className="mission-restart"
              disabled={blocked}
              onClick={() => setConfirmRestart(true)}
            >
              Restart mission
            </Button>
          )
        ) : null}
        <WorkbenchActions label="Mission actions">
          {storage.blocked ? (
            <Button variant="primary" onClick={() => start(true)}>
              Replace saved mission and start
            </Button>
          ) : phase === "briefing" ? (
            <Button variant="primary" onClick={() => start()}>
              Start mission
            </Button>
          ) : phase === "finished" ? (
            <Button
              variant="primary"
              disabled={blocked}
              onClick={() => start()}
            >
              Play again
            </Button>
          ) : (
            <>
              <Button
                variant="ghost"
                disabled={blocked || confirmRestart}
                onClick={() => advance({ kind: "wait" })}
              >
                Wait one turn
              </Button>
              <Button
                variant="primary"
                disabled={
                  blocked ||
                  confirmRestart ||
                  !destination ||
                  !vehicle ||
                  !plan ||
                  Boolean(plan.blocked)
                }
                onClick={() => {
                  if (destination && vehicle)
                    advance({ kind: "dispatch", destination, vehicle });
                }}
              >
                Dispatch supplies
              </Button>
            </>
          )}
        </WorkbenchActions>
      </div>
    </section>
  );
}
