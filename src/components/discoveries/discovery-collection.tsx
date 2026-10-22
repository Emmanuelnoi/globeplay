"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useAccount } from "@/components/account/use-account";
import { Button } from "@/components/ui/button";
import {
  loadWondersDiscoveries,
  type WondersDiscoveries,
} from "@/lib/expeditions/discoveries";
import { useDiscoverySceneStore } from "@/stores/discovery-scene-store";
import { useWorkspaceStore } from "@/stores/workspace-store";
import { DiscoveryPanel } from "./discovery-panel";

export function DiscoveryCollection({ visible }: { visible: boolean }) {
  const [expanded, setExpanded] = useState(false);
  return (
    <section className="wonders-discoveries" aria-label="Wonders discoveries">
      <button
        type="button"
        className="wonders-discovery-toggle"
        aria-expanded={expanded}
        aria-controls="wonders-discovery-panel"
        onClick={() => setExpanded((value) => !value)}
      >
        Discoveries <span aria-hidden="true">{expanded ? "−" : "+"}</span>
      </button>
      <div id="wonders-discovery-panel" hidden={!expanded}>
        {expanded && visible ? <OwnedDiscoveries /> : null}
      </div>
    </section>
  );
}

function OwnedDiscoveries() {
  const account = useAccount();
  const owner =
    account.status === "disabled" ||
    (account.status === "ready" && !account.user)
      ? "device"
      : account.status === "ready" && account.user
        ? `account:${account.user.id}`
        : null;
  if (!owner)
    return account.status === "error" ? (
      <>
        <p role="alert">
          Account verification is unavailable. Discoveries are hidden until your
          identity is verified.
        </p>
        <Button onClick={account.refresh}>Retry account verification</Button>
      </>
    ) : (
      <p role="status">Loading discoveries…</p>
    );
  return <DiscoverySession key={owner} owner={owner} />;
}

function DiscoverySession({ owner }: { owner: string }) {
  const [data, setData] = useState<WondersDiscoveries | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [focusVersion, setFocusVersion] = useState(0);
  const [retry, setRetry] = useState(0);
  const [error, setError] = useState<string | undefined>();
  const lease = useRef(Symbol("discovery-session"));
  const scope = JSON.stringify([owner, "wonders-discoveries"]);
  const select = useCallback(
    (id: string | null) => {
      const item = data?.items.find((item) => item.id === id);
      setSelectedId(item?.id ?? null);
      if (item) {
        setFocusVersion((value) => value + 1);
        useWorkspaceStore.getState().setAnnouncement(`${item.title} selected.`);
      }
    },
    [data],
  );
  useEffect(() => {
    let active = true;
    let revision = 0;
    const token = lease.current;
    useDiscoverySceneStore.getState().claim(token);
    const load = () => {
      const request = ++revision;
      useDiscoverySceneStore.getState().publish(token, null);
      setData(null);
      setSelectedId(null);
      setError(undefined);
      void loadWondersDiscoveries(owner)
        .then((result) => {
          if (active && request === revision) setData(result);
        })
        .catch(() => {
          if (active && request === revision)
            setError(
              "Saved discoveries could not be read. Existing progress is preserved; search remains available.",
            );
        });
    };
    load();
    window.addEventListener("globeplay:expedition-saved", load);
    window.addEventListener("globeplay:progress-restored", load);
    return () => {
      active = false;
      window.removeEventListener("globeplay:expedition-saved", load);
      window.removeEventListener("globeplay:progress-restored", load);
      useDiscoverySceneStore.getState().release(token);
    };
  }, [owner, retry]);
  useEffect(() => {
    useDiscoverySceneStore.getState().publish(
      lease.current,
      data && data.status !== "unavailable"
        ? {
            scope,
            landmarks: data.items.map(({ id, kind, latitude, longitude }) => ({
              id,
              kind,
              latitude,
              longitude,
            })),
            selectedId,
            focusVersion,
          }
        : null,
    );
  }, [data, scope, selectedId, focusVersion]);
  useEffect(() => {
    const picked = (event: Event) => {
      const detail = (event as CustomEvent<{ scope: string; id: string }>)
        .detail;
      if (
        detail?.scope === scope &&
        useDiscoverySceneStore.getState().lease === lease.current
      )
        select(detail.id);
    };
    window.addEventListener("globeplay:discovery-selected", picked);
    return () =>
      window.removeEventListener("globeplay:discovery-selected", picked);
  }, [scope, select]);
  return (
    <DiscoveryPanel
      items={data?.items ?? []}
      selectedId={selectedId}
      loading={!data && !error}
      failed={Boolean(error || data?.status === "unavailable")}
      message={error ?? data?.message}
      onSelect={select}
      onRetry={() => setRetry((value) => value + 1)}
      onExpeditions={() =>
        window.dispatchEvent(new Event("globeplay:open-expeditions"))
      }
      onPassport={() =>
        window.dispatchEvent(
          new CustomEvent("globeplay:open-passport", {
            detail: { source: owner === "device" ? "device" : "account" },
          }),
        )
      }
    />
  );
}
