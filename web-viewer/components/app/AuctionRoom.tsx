"use client";

import Link from "next/link";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { AuctionResults, FranchiseResult } from "@/lib/api";
import { formatRole, initials } from "@/lib/auction";
import {
  actionErrorFor,
  agoText,
  bidDigits,
  bidErrorFor,
  biddingContext,
  checkBid,
  deadEndKind,
  dockMode,
  endAuctionBody,
  isDeadEnd,
  lastLine,
  minimumNextBid,
  notAStep,
  num,
  overPurse,
  progressLine,
  rupeeText,
  stepBid,
  stepButtonAmount,
  stepLabels,
  type BiddingContext,
  type DockMode,
  type RoomLeague,
  type RoomState,
} from "@/lib/auction-room";
import { groupedRupees } from "@/lib/bid-ladder";
import { appApi } from "@/lib/client/app-api";
import { leaguePath } from "@/lib/league-detail";
import { TILE_PALETTE, tileColor } from "@/lib/league-ui";
import { Ic } from "./Ic";
import { useModalFocus } from "./useModalFocus";
import { useLiveRoom, type Phase } from "./useLiveRoom";
import "./auction-room.css";

const MONEY_NOTE = "Bids are recorded here only. No money moves through Crichere.";
const OUTBID_MS = 2_000;

/** The board's c1…c5 tile classes, picked like every other franchise tile on the web (tileColor). */
function tileClass(id: string): string {
  const i = TILE_PALETTE.indexOf(tileColor(id) as (typeof TILE_PALETTE)[number]);
  return `c${(i < 0 ? 0 : i) + 1}`;
}

function Tile({ id, name, size }: { id: string; name: string | null; size: 18 | 20 | 24 | 28 | 32 }) {
  return (
    <span className={`tile t${size} ${tileClass(id)}`} aria-hidden="true">
      {initials(name ?? "", 2)}
    </span>
  );
}

/**
 * The live auction for franchise owners and the organizer (W6 boards Main, bidder-*, organizer-*,
 * between-phone, deadend-*, dock-states, end-dialog-*, results-*, states-phone; app AuctionLiveScreen.kt
 * + AuctionViewModel.kt). Phone: top bar, content, the dock pinned at the bottom. From 600px: the
 * content, the dock as a sticky card and the franchise standings beside it.
 */
export function AuctionRoom({ league, isOrganizer, myFranchiseId }: { league: RoomLeague; isOrganizer: boolean; myFranchiseId: string | null }) {
  const room = useLiveRoom(league.id);
  const { state, results, phase, failed } = room;
  const [amount, setAmount] = useState("");
  const [bidError, setBidError] = useState<{ error: string; suggestions: number[] } | null>(null);
  const [bidding, setBidding] = useState(false);
  const [acting, setActing] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [ending, setEnding] = useState(false);
  const [endFailure, setEndFailure] = useState<"network" | "refused" | null>(null);
  const [outbid, setOutbid] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const prevMin = useRef<{ player: string | null; min: number | null }>({ player: null, min: null });
  const prevMode = useRef<{ mode: DockMode; player: string | null } | null>(null);

  const context = useMemo(() => biddingContext(league, myFranchiseId, results), [league, myFranchiseId, results]);
  const mode = dockMode(league, state, context);
  const minimum = minimumNextBid(league, state);
  const offline = phase === "reconnecting" || phase === "lost";
  const deadEnd = isDeadEnd(state);

  // The clock for "4s ago" and "updated 34s ago".
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1_000);
    return () => clearInterval(t);
  }, []);

  // Keep the Amount at least the new minimum (app applyAuctionState: pre-filled with the minimum).
  useEffect(() => {
    const player = state?.currentPlayerId ?? null;
    const before = prevMin.current;
    prevMin.current = { player, min: minimum };
    if (before.player === player && before.min === minimum) return;
    const playerChanged = before.player !== player;
    /* eslint-disable react-hooks/set-state-in-effect -- the field follows the live minimum, as in the app */
    setAmount((typed) => {
      const t = num(typed);
      if (minimum === null) return "";
      return playerChanged || t === null || t < minimum ? String(minimum) : typed;
    });
    setBidError(null);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [state?.currentPlayerId, minimum]);

  // Outbid: this franchise led the same player a moment ago and someone else now does.
  const leadBid = num(state?.currentBidAmount);
  useEffect(() => {
    const player = state?.currentPlayerId ?? null;
    const before = prevMode.current;
    prevMode.current = { mode, player };
    if (before?.mode.kind === "leading" && mode.kind === "bid" && before.player === player && leadBid !== null) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- a 2 s note driven by the feed
      setOutbid(leadBid);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the mode's kind is what changes
  }, [mode.kind, state?.currentPlayerId, leadBid]);
  useEffect(() => {
    if (outbid === null) return;
    const t = setTimeout(() => setOutbid(null), OUTBID_MS);
    return () => clearTimeout(t);
  }, [outbid]);

  async function act(action: "start" | "next-player" | "sold" | "unsold" | "undo") {
    if (!isOrganizer || acting) return;
    setActing(true);
    setActionError(null);
    const r = await appApi.auctionAction(league.id, action);
    setActing(false);
    if (r.ok) room.apply(r.data);
    else setActionError(actionErrorFor(r.error.code));
  }
  async function toggleExceed(allow: boolean) {
    if (!isOrganizer || acting) return;
    setActing(true);
    setActionError(null);
    const r = await appApi.toggleExceedPurse(league.id, allow);
    setActing(false);
    if (r.ok) room.apply(r.data);
    else setActionError(actionErrorFor(r.error.code));
  }
  async function end() {
    if (!isOrganizer || ending) return;
    setEnding(true);
    setEndFailure(null);
    const r = await appApi.auctionAction(league.id, "end");
    setEnding(false);
    setConfirmEnd(false);
    if (r.ok) room.apply(r.data);
    else if (r.error.code !== "AUCTION_NOT_IN_PROGRESS") setEndFailure(r.error.status === 0 ? "network" : "refused");
  }
  async function placeBid() {
    if (!myFranchiseId || bidding) return;
    const problem = checkBid(league, state, myFranchiseId, amount);
    if (problem) {
      setBidError(problem);
      return;
    }
    const value = Number(amount);
    setBidding(true);
    setBidError(null);
    const r = await appApi.placeBid(league.id, myFranchiseId, value);
    setBidding(false);
    if (r.ok) room.apply(r.data);
    else if (r.error.code === "BID_NOT_ON_LADDER") setBidError(notAStep(league, state, value));
    else setBidError({ error: bidErrorFor(r.error.code, league, state, context), suggestions: [] });
  }

  const back = leaguePath(league.id);
  const top = (
    <header className="topbar">
      <Link className="back" href={back} aria-label={`Back to ${league.name}`}>
        <Ic name="arrow_back" />
      </Link>
      <h1 className="title">Live Auction</h1>
      <span className="league">{league.name}</span>
    </header>
  );

  if (!state) {
    return (
      <div className="au aupage room">
        {top}
        <div className="acenter" role={failed ? undefined : "status"}>
          {failed ? (
            <>
              <Ic name="cloud_off" className="bigic" />
              <h2 className="cfail">Couldn&apos;t load the auction</h2>
              <p className="body">Check your connection and try again.</p>
              <button type="button" className="cretry" onClick={room.retry}>
                Retry
              </button>
            </>
          ) : (
            <>
              <span className="spin-gold" aria-hidden="true" />
              <p className="body">Loading auction…</p>
            </>
          )}
        </div>
      </div>
    );
  }

  const status = state.auctionStatus;
  const live = status === "IN_PROGRESS";
  const playerUp = live && !!state.currentPlayerId;
  const ownerAtDeadEnd = deadEnd && !!myFranchiseId && mode.kind !== "bid";
  const canBid = (playerUp && !!myFranchiseId) || ownerAtDeadEnd;
  const showViewer = playerUp && !canBid && !isOrganizer;
  const showDock = canBid || isOrganizer || showViewer;
  const updated = phase === "lost" && room.lastEventAt ? ` · updated ${Math.max(0, Math.floor((now - room.lastEventAt) / 1000))}s ago` : "";
  const dim = phase === "lost" ? { opacity: 0.5 } : undefined;

  return (
    <div className="au aupage room">
      {top}
      <div className="wrapw">
        <main className="colmain" id="main">
          <div className="status">
            <span className={live ? "chip-live" : "chip-plain"} style={live && (offline || deadEnd) ? { opacity: phase === "lost" ? 0.5 : 1 } : undefined}>
              {live ? "Live" : status === "NOT_STARTED" ? "Not started" : "Ended"}
            </span>
            <ConnPill phase={phase} onRetry={room.retry} />
          </div>
          {live && (
            <p className="progress" style={{ marginBottom: 0 }}>
              {progressLine(state)}
              {updated}
            </p>
          )}

          {status === "NOT_STARTED" && (
            <section className="anotice nstart">
              <Ic name="schedule" />
              <h2 className="ttl">{isOrganizer ? "Ready when you are" : "The auction hasn't started"}</h2>
              <p className="body">
                {isOrganizer ? "Current bid: none yet. Start the auction, then bring up the first player." : "It starts when the organizer opens it. This screen updates on its own."}
              </p>
            </section>
          )}

          {playerUp && <Block league={league} state={state} minimum={minimum} style={dim} />}

          {live && !playerUp && !deadEnd && (
            <section className="empty blk">
              <div className="otb">ON THE BLOCK</div>
              <h2 className="ttl">No player up yet</h2>
              <p className="body" style={{ marginBottom: 0 }}>
                {[lastLine(state.lastResult), isOrganizer ? "Bring up the next player." : "Waiting for the organizer to bring up the next player."].filter(Boolean).join(" ")}
              </p>
            </section>
          )}

          {deadEnd && <DeadEnd league={league} state={state} isOrganizer={isOrganizer} />}

          {status === "COMPLETED" && <Results results={results} league={league} />}

          {playerUp && <RecentBids state={state} now={now} />}

          <p className={playerUp ? "note noteup" : "note"}>{MONEY_NOTE}</p>
        </main>

        {showDock && (
          <aside className="coldock">
            {endFailure && (
              <div className="snack-inv" role="status">
                <span>
                  {endFailure === "network" ? "Couldn't end the auction. Check your connection and try again." : "Couldn't end the auction right now. Try again in a moment."}
                </span>
                <b>
                  <button
                    type="button"
                    onClick={() => {
                      setEndFailure(null);
                      setConfirmEnd(true);
                    }}
                  >
                    Retry
                  </button>
                </b>
              </div>
            )}
            <section className="dock card" aria-label={isOrganizer && !canBid ? "Organizer controls" : "Your bid"}>
              {showViewer && (
                <div className="viewer">
                  <Ic name="visibility" />
                  Only franchise owners can bid.
                </div>
              )}
              {canBid && context && (
                <BidForm
                  league={league}
                  state={state}
                  context={context}
                  mode={mode}
                  amount={amount}
                  error={bidError}
                  outbid={outbid}
                  busy={bidding}
                  offline={offline}
                  onAmount={(v) => {
                    setAmount(bidDigits(v));
                    setBidError(null);
                  }}
                  onStep={() => {
                    const next = stepBid(league, state, amount);
                    if (next !== null) setAmount(String(next));
                    setBidError(null);
                  }}
                  onPick={(v) => {
                    setAmount(String(v));
                    setBidError(null);
                  }}
                  onPlace={placeBid}
                />
              )}
              {isOrganizer && (
                <>
                  {canBid && <div style={{ height: 16 }} />}
                  <OrganizerControls
                    state={state}
                    deadEnd={deadEnd}
                    busy={acting || offline}
                    ending={ending}
                    onAct={act}
                    onToggle={toggleExceed}
                    onEnd={() => {
                      setEndFailure(null);
                      setConfirmEnd(true);
                    }}
                  />
                  {actionError && (
                    <p className="acterr" role="alert">
                      {actionError}
                    </p>
                  )}
                </>
              )}
            </section>
          </aside>
        )}

        <aside className="colstand">
          <Standings league={league} state={state} results={results} />
        </aside>
      </div>

      {confirmEnd && (
        <EndDialog
          body={endAuctionBody(state.playersPending ?? 0, deadEnd)}
          ending={ending}
          onCancel={() => !ending && setConfirmEnd(false)}
          onConfirm={end}
        />
      )}
    </div>
  );
}

function ConnPill({ phase, onRetry }: { phase: Phase; onRetry: () => void }) {
  if (phase === "reconnecting")
    return (
      <span className="conn re" role="status">
        <span className="spin" aria-hidden="true" />
        Reconnecting…
      </span>
    );
  if (phase === "lost")
    return (
      <button type="button" className="conn lost" aria-label="Connection lost. Retry" onClick={onRetry}>
        <Ic name="cloud_off" />
        Connection lost<span className="retry">Retry</span>
      </button>
    );
  if (phase === "back")
    return (
      <span className="conn ok" role="status">
        <Ic name="check" />
        Back online
      </span>
    );
  return null;
}

function Block({ league, state, minimum, style }: { league: RoomLeague; state: RoomState; minimum: number | null; style?: React.CSSProperties }) {
  const name = state.currentPlayerName ?? "Unnamed player";
  const bid = num(state.currentBidAmount);
  const labels = stepLabels(league, state);
  const photo = !state.currentPlayerPhotoRemoved ? state.currentPlayerPhotoUrl : null;
  return (
    <section className="block blk" style={style} aria-label="On the block">
      <div className="who">
        <div className="photo" aria-hidden="true">
          {initials(name, 2)}
          {/* eslint-disable-next-line @next/next/no-img-element -- the player's own photo URL */}
          {photo && <img src={photo} alt="" />}
        </div>
        <div style={{ minWidth: 0 }}>
          <div className="otb">ON THE BLOCK</div>
          <h2 className="pname">{name}</h2>
          {state.currentPlayerRole && <span className="role">{formatRole(state.currentPlayerRole)}</span>}
        </div>
      </div>
      <div className="rule" />
      <div className="lbl">Current bid</div>
      <div className="bidrow" aria-live="polite">
        <span className="bid">{bid !== null ? rupeeText(bid) : "No bids yet"}</span>
        {bid !== null && state.currentLeadingFranchiseId && (
          <span className="leader">
            <Tile id={state.currentLeadingFranchiseId} name={state.currentLeadingFranchiseName} size={20} />
            {state.currentLeadingFranchiseName ?? "Franchise"}
          </span>
        )}
      </div>
      {minimum !== null && (
        <div className="next">
          {bid === null ? "Opening bid at least " : "Next bid at least "}
          <span className="mono">{rupeeText(minimum)}</span>
        </div>
      )}
      {labels.length > 0 && (
        <div className="steps" aria-label="Bid steps">
          {labels.map((l) => (
            <span key={l.text} className={l.isCurrent ? "step cur" : "step"}>
              {l.text}
            </span>
          ))}
        </div>
      )}
    </section>
  );
}

function RecentBids({ state, now }: { state: RoomState; now: number }) {
  const bids = state.recentBids.slice(0, 5);
  return (
    <>
      <h3 className="h-sec">Recent bids</h3>
      {bids.length === 0 ? (
        <p className="body">No bids yet.</p>
      ) : (
        <div className="bids">
          {bids.map((b, i) => (
            <div key={`${b.franchiseId}-${b.placedAt}-${i}`} className={i === 0 ? "brow top" : "brow"}>
              <Tile id={b.franchiseId} name={b.franchiseName} size={24} />
              <span className="fn">{b.franchiseName ?? "Franchise"}</span>
              <span className="amt">{rupeeText(Number(b.amount))}</span>
              <span className="ago">{agoText((now - new Date(b.placedAt).getTime()) / 1000)}</span>
            </div>
          ))}
        </div>
      )}
    </>
  );
}

function DeadEnd({ league, state, isOrganizer }: { league: RoomLeague; state: RoomState; isOrganizer: boolean }) {
  const kind = deadEndKind(state.squadsFull ?? 0, state.purseBelowBase ?? 0);
  const base = league.auctionBasePrice !== null ? rupeeText(league.auctionBasePrice) : "";
  const total = state.franchisesTotal ?? 0;
  const pending = state.playersPending ?? 0;
  const last = lastLine(state.lastResult);
  return (
    <section className={isOrganizer ? "dead blk" : "dead view blk"}>
      <div className="badge">
        <Ic name="block" />
      </div>
      <h2 className="ttl">{isOrganizer ? "No franchise can bid on the remaining players" : "Bidding has closed"}</h2>
      <p className="txt" style={{ marginBottom: 0 }}>
        {!isOrganizer ? (
          "No franchise can buy the remaining players. Waiting for the organizer to end the auction."
        ) : kind === "allFull" ? (
          "Every squad is full, so nothing else can sell. End the auction to publish the results."
        ) : (
          <>
            {kind === "allPurse"
              ? `Every purse is below the ${base} base price, so nothing else can sell. End the auction, or turn on `
              : `Squads are full or purses are below the ${base} base price, so nothing else can sell. End the auction, or turn on `}
            <b>Allow exceeding purse</b> to let franchises keep buying.
          </>
        )}
      </p>
      <div className="rule" style={{ margin: "10px 0 6px" }} />
      {(state.squadsFull ?? 0) > 0 && (
        <div className="brk">
          <span>Squads full</span>
          <span className="mono">
            {state.squadsFull} of {total}
          </span>
        </div>
      )}
      {(state.purseBelowBase ?? 0) > 0 && (
        <div className="brk">
          <span>Purse below base price</span>
          <span className="mono">
            {state.purseBelowBase} of {total}
          </span>
        </div>
      )}
      <div className="brk">
        <span>Left in pool</span>
        <span className="mono">{pending === 1 ? "1 player" : `${pending} players`}</span>
      </div>
      {last && (
        <p className="last" style={{ marginBottom: 0 }}>
          {last}
        </p>
      )}
    </section>
  );
}

function BidForm({
  league,
  state,
  context,
  mode,
  amount,
  error,
  outbid,
  busy,
  offline,
  onAmount,
  onStep,
  onPick,
  onPlace,
}: {
  league: RoomLeague;
  state: RoomState;
  context: BiddingContext;
  mode: DockMode;
  amount: string;
  error: { error: string; suggestions: number[] } | null;
  outbid: number | null;
  busy: boolean;
  offline: boolean;
  onAmount: (v: string) => void;
  onStep: () => void;
  onPick: (v: number) => void;
  onPlace: () => void;
}) {
  const id = useId();
  const [focus, setFocus] = useState(false);
  const over = overPurse(context.purseLeft);
  const step = stepButtonAmount(league, state, amount);
  const inert = mode.kind !== "bid" || offline;
  const off = busy || offline;
  const amountCls = ["amount", off ? "off" : error ? "err" : focus ? "focus" : ""].filter(Boolean).join(" ");
  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        if (!inert) onPlace();
      }}
    >
      <div className="as">
        <Tile id={context.franchiseId} name={context.franchiseName} size={18} />
        <span>
          Bidding as <b>{context.franchiseName}</b>
          {over !== null ? (
            <>
              {" · "}
              <span className="overp">
                <span className="mono">{rupeeText(over)}</span> over purse
              </span>
            </>
          ) : context.purseLeft !== null ? (
            ` · ${rupeeText(context.purseLeft)} left`
          ) : null}
          {context.squadMax !== null && ` · ${context.playersWon}/${context.squadMax} players`}
        </span>
      </div>

      {mode.kind === "bid" ? (
        <>
          <div className={amountCls}>
            <div className="box">
              <span className="cur">₹</span>
              <input
                id={id}
                className="val"
                value={outbid !== null || !amount ? "" : groupedRupees(Number(amount))}
                inputMode="numeric"
                autoComplete="off"
                enterKeyHint="send"
                disabled={off}
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? `${id}-err` : undefined}
                onFocus={() => setFocus(true)}
                onBlur={() => setFocus(false)}
                onChange={(e) => onAmount(e.target.value)}
              />
              {outbid !== null && (
                <span className="outbid" role="status">
                  Outbid · <span className="mono">{rupeeText(outbid)}</span>
                </span>
              )}
              {step !== null && (
                <button type="button" className="add" disabled={off} onClick={onStep} aria-label={`Add ₹${groupedRupees(step)} step`}>
                  <Ic name="add" />
                  {groupedRupees(step)}
                </button>
              )}
              {error && <Ic name="error" className="errc" />}
            </div>
            <label className="tag" htmlFor={id}>
              Amount
            </label>
          </div>
          {error && (
            <div className="errline" id={`${id}-err`} role="alert">
              <span>
                {error.error}
                {error.suggestions.length > 0 && " Try"}
              </span>
              {error.suggestions.map((s) => (
                <button key={s} type="button" className="sugg" onClick={() => onPick(s)}>
                  {rupeeText(s)}
                </button>
              ))}
            </div>
          )}
        </>
      ) : (
        <div className={mode.kind === "leading" ? "tilestat tlead" : "tilestat"} role="status">
          <Ic name={mode.kind === "leading" ? "check_circle_fill" : mode.kind === "squadFull" ? "groups" : "account_balance_wallet"} />
          <div>
            <div className="t1">
              {mode.kind === "leading" ? (
                <>
                  You&apos;re leading at <span className="mono">{rupeeText(mode.amount)}</span>
                </>
              ) : mode.kind === "squadFull" ? (
                `Your squad is full (${mode.playersWon}/${mode.squadMax}).`
              ) : (
                "Your purse can't cover the next bid."
              )}
            </div>
            <div className="t2">
              {mode.kind === "leading" ? (
                "Bidding reopens if someone outbids you."
              ) : mode.kind === "squadFull" ? (
                "You can keep watching. Bidding is off for you."
              ) : (
                <>
                  Next bid at least <span className="mono">{rupeeText(mode.minimum)}</span>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      <div className={["btns", inert ? "inert" : "", busy ? "busy" : ""].filter(Boolean).join(" ")}>
        <button type="submit" className="place" disabled={inert || busy} aria-busy={busy}>
          {busy && <span className="spin-dark" aria-hidden="true" />}
          {busy ? "Placing…" : "Place Bid"}
        </button>
      </div>
      <div className="hint">
        <span>
          <span className="kbd">Enter</span> places the bid
        </span>
      </div>
    </form>
  );
}

function OrganizerControls({
  state,
  deadEnd,
  busy,
  ending,
  onAct,
  onToggle,
  onEnd,
}: {
  state: RoomState;
  deadEnd: boolean;
  busy: boolean;
  ending: boolean;
  onAct: (a: "start" | "next-player" | "sold" | "unsold" | "undo") => void;
  onToggle: (allow: boolean) => void;
  onEnd: () => void;
}) {
  const status = state.auctionStatus;
  const leader = state.currentLeadingFranchiseName;
  const bid = num(state.currentBidAmount);
  const toggle = (
    <button
      type="button"
      className={state.allowExceedPurse ? "sw on" : "sw"}
      role="switch"
      aria-checked={state.allowExceedPurse}
      aria-label="Allow exceeding purse"
      disabled={busy}
      onClick={() => onToggle(!state.allowExceedPurse)}
    />
  );
  const exceedRow = (
    <div className="switchrow">
      <span>Allow exceeding purse</span>
      {toggle}
    </div>
  );
  const endo = (
    <button type="button" className="endo" disabled={busy || ending} onClick={onEnd}>
      <Ic name="stop_circle" />
      End Auction
    </button>
  );
  return (
    <>
      <h3 className="org-h">Organizer controls</h3>
      {status === "NOT_STARTED" ? (
        <button type="button" className="dbtn pri" style={{ width: "100%" }} disabled={busy} onClick={() => onAct("start")}>
          <Ic name="play_arrow" />
          Start Auction
        </button>
      ) : status === "COMPLETED" ? (
        <button type="button" className="dbtn" style={{ width: "100%" }} disabled={busy} onClick={() => onAct("undo")}>
          <Ic name="undo" />
          Undo
        </button>
      ) : state.currentPlayerId ? (
        <>
          <button type="button" className="sold" disabled={busy || !state.currentLeadingFranchiseId} style={!state.currentLeadingFranchiseId ? { opacity: 0.4 } : undefined} onClick={() => onAct("sold")}>
            <Ic name="gavel" />
            {leader && bid !== null ? (
              <>
                Sold to {leader} · <span className="mono">{rupeeText(bid)}</span>
              </>
            ) : (
              "Sold"
            )}
          </button>
          <div className="row3">
            <button type="button" className="dbtn" disabled={busy} onClick={() => onAct("unsold")}>
              <Ic name="block" />
              Unsold
            </button>
            <button type="button" className="dbtn dis" disabled>
              <Ic name="skip_next" />
              Next Player
            </button>
            <button type="button" className="dbtn" disabled={busy} onClick={() => onAct("undo")}>
              <Ic name="undo" />
              Undo
            </button>
          </div>
          {exceedRow}
          {endo}
        </>
      ) : deadEnd ? (
        <>
          <div className="row3" style={{ marginTop: 0 }}>
            <button type="button" className="dbtn" disabled={busy} onClick={() => onAct("next-player")}>
              <Ic name="skip_next" />
              Next Player
            </button>
            <button type="button" className="dbtn" disabled={busy} onClick={() => onAct("undo")}>
              <Ic name="undo" />
              Undo
            </button>
          </div>
          {(state.purseBelowBase ?? 0) > 0 ? (
            <div className="allow">
              <div style={{ flex: 1 }}>
                <div className="a1">Allow exceeding purse</div>
                <div className="a2">
                  {state.purseBelowBase === 1 ? "1 franchise is stopped by its purse" : `${state.purseBelowBase} franchises are stopped by their purse`}
                </div>
              </div>
              {toggle}
            </div>
          ) : (
            exceedRow
          )}
          <button type="button" className="endf" disabled={busy || ending} onClick={onEnd}>
            <Ic name="stop_circle" />
            End Auction
          </button>
        </>
      ) : (
        <>
          <button type="button" className="dbtn pri" style={{ width: "100%" }} disabled={busy} onClick={() => onAct("next-player")}>
            <Ic name="skip_next" />
            Next Player
          </button>
          <button type="button" className="dbtn" style={{ width: "100%", marginTop: 12 }} disabled={busy} onClick={() => onAct("undo")}>
            <Ic name="undo" />
            Undo
          </button>
          {exceedRow}
          {endo}
        </>
      )}
    </>
  );
}

function Standings({ league, state, results }: { league: RoomLeague; state: RoomState; results: AuctionResults | null }) {
  const max = league.auctionSquadMax ?? 0;
  const min = league.auctionSquadMin ?? 0;
  const purse = league.auctionPurse;
  const rows = results?.franchises ?? [];
  if (!rows.length) return null;
  return (
    <section className="stand" aria-label="Franchise standings">
      <div className="stand-h">
        <span className="t">Franchise standings</span>
        {max > 0 && (
          <span className="m">
            Squad {min}–{max}
          </span>
        )}
      </div>
      {rows.map((f) => {
        const leading = state.currentLeadingFranchiseId === f.franchiseId && !!state.currentPlayerId;
        const left = num(f.purseRemaining);
        const won = f.playersWon.length;
        const pct = purse && left !== null ? Math.max(0, Math.min(100, (left / purse) * 100)) : 0;
        return (
          <div key={f.franchiseId} className={leading ? "st stlead" : "st"}>
            <div className="st-top">
              <Tile id={f.franchiseId} name={f.franchiseName} size={28} />
              <span className="nm">{f.franchiseName}</span>
              {leading && <span className="lt">LEADING</span>}
              <span className="sq">
                {won}
                <span> plyrs</span>
              </span>
            </div>
            {max > 0 && (
              <div className="pips" aria-hidden="true" style={{ gridTemplateColumns: `repeat(${max}, minmax(0, 1fr))` }}>
                {Array.from({ length: max }, (_, i) => (
                  <i key={i} className={i < won ? "pip on" : i < min ? "pip min" : "pip"} />
                ))}
              </div>
            )}
            <div className="stpl">
              <span>Purse left</span>
              <span className="mono">{left !== null ? rupeeText(left) : "—"}</span>
            </div>
            <div className="track" aria-hidden="true">
              <i style={{ width: `${pct}%` }} />
            </div>
          </div>
        );
      })}
    </section>
  );
}

function Results({ results, league }: { results: AuctionResults | null; league: RoomLeague }) {
  const rows = results?.franchises ?? [];
  // One card open at a time, the first to start with (app ResultsSection).
  const [expanded, setExpanded] = useState<string | null>(null);
  const [all, setAll] = useState<Set<string>>(new Set());
  const openId = expanded ?? rows[0]?.franchiseId ?? null;
  return (
    <>
      <p className="ended">This auction has ended.</p>
      <h2 className="res-h">Results</h2>
      {rows.length === 0 ? (
        <p className="body">No franchises took part.</p>
      ) : (
        <div className="rgrid">
          {rows.map((f) => (
            <ResultCard
              key={f.franchiseId}
              f={f}
              purse={league.auctionPurse}
              open={openId === f.franchiseId}
              showAll={all.has(f.franchiseId)}
              onToggle={() => setExpanded(openId === f.franchiseId ? "" : f.franchiseId)}
              onAll={() => setAll((x) => new Set(x).add(f.franchiseId))}
            />
          ))}
        </div>
      )}
    </>
  );
}

function ResultCard({ f, purse, open, showAll, onToggle, onAll }: { f: FranchiseResult; purse: number | null; open: boolean; showAll: boolean; onToggle: () => void; onAll: () => void }) {
  const spent = num(f.purseSpent) ?? 0;
  const left = num(f.purseRemaining);
  const over = overPurse(left);
  const n = f.playersWon.length;
  const shown = showAll ? f.playersWon : f.playersWon.slice(0, 4);
  return (
    <section className={["rcard", over !== null ? "over" : open ? "open" : ""].filter(Boolean).join(" ")}>
      <button type="button" className="rhead" style={{ width: "100%", textAlign: "left" }} aria-expanded={open} onClick={onToggle}>
        <Tile id={f.franchiseId} name={f.franchiseName} size={32} />
        <span style={{ flex: 1, minWidth: 0 }}>
          <span className="nm" style={{ display: "block" }}>
            {f.franchiseName}
          </span>
          <span className="meta" style={{ display: "block" }}>
            {n} {n === 1 ? "player" : "players"} · <span className="mono">{rupeeText(spent)}</span> spent
            {over === null && left !== null && (
              <>
                {" · "}
                <span className="mono">{rupeeText(left)}</span> left
              </>
            )}
            {f.belowSquadMin && <span style={{ color: "#ff8b70" }}> · below min squad</span>}
          </span>
          {over !== null && (
            <span className="ov">
              <Ic name="error" />
              <span>
                <span className="mono">{rupeeText(over)}</span> over purse
              </span>
            </span>
          )}
        </span>
        <Ic name={open ? "expand_less" : "expand_more"} className="chev" />
      </button>
      {open && (
        <div className="rbody">
          {n === 0 ? (
            <p className="body">No players won.</p>
          ) : (
            shown.map((p) => (
              <div className="prow" key={p.playerId}>
                <span className="pp">{initials(p.playerName ?? "", 2)}</span>
                <span className="n">{p.playerName ?? "Unnamed player"}</span>
                <span className="mono">{rupeeText(Number(p.soldPrice))}</span>
              </div>
            ))
          )}
          {!showAll && n > 4 && (
            <button type="button" className="showall" style={{ width: "100%", textAlign: "left" }} onClick={onAll}>
              Show all {n}
            </button>
          )}
          {over !== null && purse !== null && (
            <div className="pfoot">
              <span>
                Purse <span className="mono">{rupeeText(purse)}</span>
              </span>
              <span className="sp">
                Spent <span className="mono">{rupeeText(spent)}</span>
              </span>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

function EndDialog({ body, ending, onCancel, onConfirm }: { body: { prefix: string; emphasis: string; suffix: string }; ending: boolean; onCancel: () => void; onConfirm: () => void }) {
  const ref = useRef<HTMLElement>(null);
  const titleId = useId();
  useModalFocus(ref, onCancel);
  return (
    <div className="scrim">
      <section ref={ref} className="dlg" role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1}>
        <h2 id={titleId}>End the auction?</h2>
        <p>
          {body.prefix}
          {body.emphasis && <b>{body.emphasis}</b>}
          {body.suffix}
        </p>
        <div className="acts">
          <button type="button" className="cancel" disabled={ending} style={ending ? { opacity: 0.38 } : undefined} onClick={onCancel}>
            Cancel
          </button>
          <button type="button" className="confirm" disabled={ending} onClick={onConfirm}>
            {ending && <span className="spin-alert" aria-hidden="true" />}
            {ending ? "Ending…" : "End auction"}
          </button>
        </div>
      </section>
    </div>
  );
}
