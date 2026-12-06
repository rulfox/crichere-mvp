import { useCallback, useEffect, useRef, useState } from "react";
import { auctionStreamUrl, fetchResults, type AuctionResults } from "@/lib/api";
import type { RoomState } from "@/lib/auction-room";

export type Phase = "online" | "reconnecting" | "lost" | "back";

const GRACE_MS = 1_000;
const LOST_AFTER_MS = 30_000;
const BACK_ONLINE_MS = 1_500;
const RETRY_DELAYS_MS = [2_000, 4_000, 8_000, 15_000];

/**
 * The live auction feed for bidders and the organizer (docs/WEB-W5.md D28): the public stream read
 * straight from the backend, as the viewer does. Unlike the viewer it shows every state at once (no
 * SOLD hold) and keeps the app's connection pill timers (AuctionViewModel): nothing for a 1 s blip,
 * "Reconnecting" after it, "Connection lost" 30 s after the drop, "Back online" for 1.5 s. Results
 * reload when a sale changes the squads; actions' own responses go through `apply`.
 */
export function useLiveRoom(leagueId: string) {
  const [state, setState] = useState<RoomState | null>(null);
  const [results, setResults] = useState<AuctionResults | null>(null);
  const [phase, setPhase] = useState<Phase>("online");
  const [failed, setFailed] = useState(false);
  const [lastEventAt, setLastEventAt] = useState<number | null>(null);
  const [epoch, setEpoch] = useState(0);
  const latest = useRef<RoomState | null>(null);
  const phaseRef = useRef<Phase>("online");
  const timers = useRef<{ grace?: ReturnType<typeof setTimeout>; lost?: ReturnType<typeof setTimeout>; back?: ReturnType<typeof setTimeout> }>({});

  const setPhaseBoth = (p: Phase) => {
    phaseRef.current = p;
    setPhase(p);
  };

  const loadResults = useCallback(() => {
    fetchResults(leagueId)
      .then(setResults)
      .catch(() => {
        /* non-fatal: the live state is right without standings */
      });
  }, [leagueId]);

  /** A new state from the stream or an action's response. */
  const apply = useCallback(
    (next: RoomState) => {
      const previous = latest.current;
      latest.current = next;
      setState(next);
      const squadsChanged = !previous || previous.playersSold !== next.playersSold || previous.auctionStatus !== next.auctionStatus;
      if (next.auctionStatus !== "NOT_STARTED" && squadsChanged) loadResults();
    },
    [loadResults],
  );

  useEffect(() => {
    let cancelled = false;
    let source: EventSource | null = null;
    let attempt = 0;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;
    const t = timers.current;

    const dropped = () => {
      clearTimeout(t.back);
      if (t.grace || t.lost) return;
      t.grace = setTimeout(() => {
        t.grace = undefined;
        if (phaseRef.current !== "lost") setPhaseBoth("reconnecting");
      }, GRACE_MS);
      t.lost = setTimeout(() => {
        t.lost = undefined;
        setPhaseBoth("lost");
      }, LOST_AFTER_MS);
    };
    const fed = () => {
      clearTimeout(t.grace);
      clearTimeout(t.lost);
      t.grace = t.lost = undefined;
      const p = phaseRef.current;
      if (p !== "reconnecting" && p !== "lost") return;
      setPhaseBoth("back");
      clearTimeout(t.back);
      t.back = setTimeout(() => {
        if (phaseRef.current === "back") setPhaseBoth("online");
      }, BACK_ONLINE_MS);
    };

    const connect = () => {
      source = new EventSource(auctionStreamUrl(leagueId));
      source.addEventListener("auction-state", (event) => {
        if (cancelled) return;
        attempt = 0;
        setFailed(false);
        setLastEventAt(Date.now());
        fed();
        apply(JSON.parse((event as MessageEvent).data));
      });
      source.addEventListener("error", () => {
        if (cancelled || !source) return;
        if (!latest.current) {
          // Nothing on screen yet: "Couldn't load the auction" with its own Retry.
          source.close();
          setFailed(true);
          return;
        }
        dropped();
        if (source.readyState === 2) {
          source.close();
          retryTimer = setTimeout(connect, RETRY_DELAYS_MS[Math.min(attempt, RETRY_DELAYS_MS.length - 1)]);
          attempt += 1;
        }
      });
    };

    connect();
    return () => {
      cancelled = true;
      clearTimeout(retryTimer);
      clearTimeout(t.grace);
      clearTimeout(t.lost);
      clearTimeout(t.back);
      t.grace = t.lost = t.back = undefined;
      source?.close();
    };
  }, [leagueId, apply, epoch]);

  /** Retry on "Couldn't load" or the "Connection lost" pill: back to Reconnecting, a fresh connection. */
  const retry = useCallback(() => {
    setFailed(false);
    if (phaseRef.current === "lost") setPhaseBoth("reconnecting");
    setEpoch((e) => e + 1);
  }, []);

  return { state, results, phase, failed, lastEventAt, apply, retry, loadResults };
}
