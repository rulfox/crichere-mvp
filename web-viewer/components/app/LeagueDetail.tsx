"use client";
/* eslint-disable @next/next/no-img-element -- user uploads on our S3 host; plain <img> keeps next/image remotePatterns closed */

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { appApi, type RowAction } from "@/lib/client/app-api";
import {
  auctionButton,
  auctionPath,
  awardTiles,
  BLOCK_FOOTER,
  BLOCK_POINTS,
  capacityFees,
  claimPath,
  COMPLETE_BODY,
  completeOutcome,
  completeTitle,
  factLines,
  franchiseSubtitle,
  isCompleted,
  auctionLive,
  joinPath,
  leaguePath,
  LEAVE_BODY,
  LEAVE_TITLE,
  memberFollows,
  myLeavePending,
  organizerActionError,
  playerSubtitle,
  playerTitle,
  registeredCard,
  rosterSections,
  shareText,
  signInPath,
  viewerOf,
  visitorActions,
  watchLink,
  firstName,
  toDetailLeague,
  blockedNoticeBody,
  endLinks,
  hiddenByBlock,
  organizerLabel,
  withoutOrganizerUploads,
  type ReportSubject,
  type DetailFranchise,
  type DetailLeague,
  type DetailPlayer,
} from "@/lib/league-detail";
import { shortCode, tileColor, TILE_PALETTE } from "@/lib/league-ui";
import { PLAY_STORE_URL } from "@/lib/store";
import { Dialog } from "./Dialog";
import { Ic } from "./Ic";
import { ReportSheet } from "./ReportSheet";
import { ScreenshotLightbox } from "./ScreenshotLightbox";
import { ShellNav } from "./ShellNav";
import { useSnack } from "./Snack";
import { useOnline } from "./AppChrome";

type Props = {
  id: string;
  /** Signed in: who this person has blocked, read on the server so a hidden league never flashes. */
  initialBlocked?: string[];
  /** Server-rendered league (signed out: players already removed, D19), or null when it couldn't load. */
  initial: DetailLeague | null;
  /** Signed-in user id; null signed out. */
  me: string | null;
};

/** Opens below the ⋮ button, or above it when there isn't room below. */
type Menu = { userId: string; name: string; right: number } & ({ top: number } | { bottom: number });
type Shot = { kind: "players" | "franchises"; rowId: string; name: string; url: string };

const tone = (id: string) => `c${TILE_PALETTE.indexOf(tileColor(id) as (typeof TILE_PALETTE)[number]) + 1}`;

/** "Arjun Menon" → "AM" (roster avatars on the boards). */
export function initials(name: string | null | undefined): string {
  const words = (name ?? "").trim().split(/\s+/).filter((w) => /^\p{L}/u.test(w));
  return words
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("");
}

/**
 * League detail (docs/WEB-W3.md; app LeagueDetailScreen.kt). One page for every viewer: signed out
 * (detail-tablet: Sign in / Get the app, actions lead to sign in, no player names), visitor, member,
 * organizer (D20: only the items built so far), completed and auction live. Phone: the Main board
 * (full-bleed banner, back on the banner, no bottom bar). From 600px: the desktop boards (rail or
 * sidebar, "Leagues" back link, info left, awards and rosters right). Every change reloads the league,
 * as the app does.
 */
export function LeagueDetail({ id, initial, me, initialBlocked = [] }: Props) {
  const signedIn = me !== null;
  const online = useOnline();
  const [league, setLeague] = useState<DetailLeague | null>(initial);
  const [failed, setFailed] = useState(initial === null);
  const [loading, setLoading] = useState(false);
  const [blocked, setBlocked] = useState<Set<string>>(() => new Set(initialBlocked));
  const [report, setReport] = useState<ReportSubject | null>(null);
  const [handoverHidden, setHandoverHidden] = useState(false);
  const reportBlocked = useRef<{ userId: string; name: string } | null>(null);
  const [busy, setBusy] = useState<Set<string>>(new Set());
  const [followBusy, setFollowBusy] = useState(false);
  const [rowError, setRowError] = useState<string | null>(null);
  const [dialog, setDialog] = useState<null | "complete" | "leave" | { block: { userId: string; name: string } }>(null);
  const [dialogBusy, setDialogBusy] = useState(false);
  const [blockFailed, setBlockFailed] = useState(false);
  const [menu, setMenu] = useState<Menu | null>(null);
  const [shot, setShot] = useState<Shot | null>(null);
  const { snack, show } = useSnack();

  const reload = useCallback(async (): Promise<DetailLeague | null> => {
    setLoading(true);
    const r = await appApi.league(id);
    setLoading(false);
    if (r.ok) {
      const next = toDetailLeague(r.data);
      setLeague(next);
      setFailed(false);
      return next;
    }
    setFailed(true);
    return null;
  }, [id]);

  // Signed in: who you've blocked ("· Blocked" on rows, Block or Unblock in the menu).
  const loadBlocks = useCallback(async () => {
    if (!signedIn) return;
    const r = await appApi.blocks();
    if (r.ok) setBlocked(new Set(r.data.map((b) => b.userId)));
  }, [signedIn]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- first load of client-only data
    void loadBlocks();
    if (signedIn && initial === null) void reload();
  }, [loadBlocks, reload, signedIn, initial]);

  const header = !signedIn && <SignedOutHeader />;

  if (!league) {
    return (
      <Frame signedIn={signedIn} header={header}>
        <div className="ldfail">
          <div className="flowbar ldfailbar">
            <Link className="backbtn" href="/leagues" aria-label="Back">
              <Ic name="arrow_back" />
            </Link>
          </div>
          <div className="ldfailbody">
            <Ic name="cloud_off" className="big" />
            <h2>Couldn&apos;t load this league</h2>
            <p className="lead" style={{ marginTop: 8 }}>Check your connection and try again.</p>
            <button
              type="button"
              className="pill42 o"
              style={{ marginTop: 18 }}
              disabled={loading}
              onClick={() => (signedIn ? void reload() : window.location.reload())}
            >
              Retry
            </button>
            {failed && null}
          </div>
        </div>
      </Frame>
    );
  }

  const viewer = viewerOf(league, me);

  // R9a: blocked the organizer and not part of the league -- only the notice.
  if (hiddenByBlock(league, viewer, blocked)) {
    const name = organizerLabel(league);
    return (
      <Frame signedIn={signedIn} header={header}>
        <div className="wrap ldblk">
          <div className="flowbar ldfailbar">
            <Link className="backbtn" href="/leagues" aria-label="Back">
              <Ic name="arrow_back" />
            </Link>
          </div>
          <Link className="txtact ldback" href="/leagues">
            <Ic name="arrow_back" />
            Leagues
          </Link>
          <div className="ldblkbody">
            <div className="blknote">
              <h2>You blocked this league&apos;s organizer</h2>
              <p>{blockedNoticeBody(league)}</p>
              <button type="button" className="ub" disabled={!online} onClick={() => void setBlock(league.organizerUserId, name, false, false)}>
                Unblock {name}
              </button>
              <Link className="hm" href="/leagues">
                Go to Home
              </Link>
            </div>
          </div>
        </div>
        {snack}
      </Frame>
    );
  }

  // R9b: a member keeps the league, without the organizer's uploads.
  const orgBlocked = blocked.has(league.organizerUserId);
  const shown = orgBlocked ? withoutOrganizerUploads(league) : league;
  const links = endLinks(league, viewer, blocked);
  const facts = factLines(league);
  const cap = capacityFees(league);
  const reg = registeredCard(league, viewer);
  const leavePending = myLeavePending(viewer);
  const visitor = visitorActions(league, viewer);
  const completed = isCompleted(league);
  const live = auctionLive(league);
  const auction = auctionButton(league);
  const awards = awardTiles(league);
  const here = leaguePath(league.id);

  async function toggleFollow() {
    if (!league) return;
    setFollowBusy(true);
    const r = await appApi.follow(league.id, !league.following);
    if (r.ok) await reload();
    setFollowBusy(false);
  }

  async function rowAction(kind: "players" | "franchises", rowId: string, action: RowAction) {
    if (!league) return;
    setRowError(null);
    setBusy((b) => new Set(b).add(`${rowId}:${action}`));
    const r = await appApi.rowAction(league.id, kind, rowId, action);
    if (!r.ok) setRowError(organizerActionError(r.error.code));
    await reload();
    setBusy((b) => {
      const next = new Set(b);
      next.delete(`${rowId}:${action}`);
      return next;
    });
  }

  async function markCompleted() {
    if (!league) return;
    setDialogBusy(true);
    const r = await appApi.complete(league.id);
    setDialogBusy(false);
    setDialog(null);
    const outcome = completeOutcome(r.ok ? null : r.error.code);
    show(outcome.message, {
      sticky: outcome.sticky,
      action:
        outcome.action === "retry"
          ? { label: "Retry", run: () => setDialog("complete") }
          : outcome.action === "auction"
            ? { label: "Open auction", run: () => (window.location.href = auctionPath(league.id)) }
            : undefined,
    });
    await reload();
  }

  async function requestLeave() {
    if (!league) return;
    const row = viewer.myPlayer ?? viewer.myFranchise;
    if (!row) return;
    setDialogBusy(true);
    await appApi.rowAction(league.id, viewer.myPlayer ? "players" : "franchises", row.id, "leave");
    setDialogBusy(false);
    setDialog(null);
    await reload();
  }

  async function setBlock(userId: string, name: string, on: boolean, fromDialog: boolean) {
    if (fromDialog) {
      setDialogBusy(true);
      setBlockFailed(false);
    }
    const r = await appApi.block(userId, on);
    if (fromDialog) setDialogBusy(false);
    if (!r.ok) {
      if (fromDialog) setBlockFailed(true);
      return;
    }
    if (fromDialog) setDialog(null);
    setBlocked((s) => {
      const next = new Set(s);
      if (on) next.add(userId);
      else next.delete(userId);
      return next;
    });
    show(`${name} ${on ? "blocked" : "unblocked"}`, {
      ms: 6000,
      action: { label: "Undo", run: () => void setBlock(userId, name, !on, false) },
    });
  }

  async function share() {
    if (!league) return;
    const s = shareText(league);
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title: s.title, text: s.text, url: s.url });
        return;
      } catch (e) {
        if ((e as DOMException)?.name === "AbortError") return;
      }
    }
    await copy(`${s.text}\n${s.url}`, "Link copied");
  }

  async function copy(text: string, done: string) {
    try {
      await navigator.clipboard.writeText(text);
      show(done, { ms: 3000 });
    } catch {
      show("Couldn't copy. Select and copy the link instead.", { ms: 3000 });
    }
  }

  function openMenu(e: React.MouseEvent<HTMLButtonElement>, userId: string, name: string) {
    const rect = e.currentTarget.getBoundingClientRect();
    const right = Math.max(8, window.innerWidth - rect.right);
    const MENU_HEIGHT = 170; // header + Report + Block (.menuc)
    setMenu(
      rect.bottom + 4 + MENU_HEIGHT <= window.innerHeight
        ? { userId, name, right, top: rect.bottom + 4 }
        : { userId, name, right, bottom: window.innerHeight - rect.top + 4 },
    );
  }

  async function openShot(kind: "players" | "franchises", rowId: string, name: string, url: string) {
    setShot({ kind, rowId, name, url });
  }

  /** Lightbox "Retry": signed links expire, so fetch the league again for a fresh one. */
  async function freshShot(): Promise<string | null> {
    if (!shot) return null;
    const next = await reload();
    const rows: (DetailPlayer | DetailFranchise)[] = next ? next[shot.kind] : [];
    return rows.find((r) => r.id === shot.rowId)?.paymentScreenshotUrl ?? null;
  }

  const menuFor = (userId: string, deleted: boolean) => signedIn && userId !== me && !deleted;

  /* ---- Rows ---- */

  function playerRow(p: DetailPlayer) {
    const isBlocked = blocked.has(p.userId);
    const neutral = p.deleted || isBlocked || p.photoRemoved;
    const name = playerTitle(p, me);
    return (
      <div className="rrow" key={p.id}>
        <span className="rav">
          {neutral ? <Ic name="account_circle" /> : initials(p.name)}
          {!neutral && p.photoUrl && <img src={p.photoUrl} alt="" loading="lazy" />}
        </span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="t">{name}</div>
          <div className="s">{playerSubtitle(league!, p, isBlocked)}</div>
          {rowActs("players", p.id, p.paymentScreenshotUrl, p.leaveRequestedAt, p.name ?? "Player")}
        </div>
        {menuFor(p.userId, p.deleted) && (
          <button type="button" className="kb" aria-label={`More for ${p.name ?? "Player"}`} onClick={(e) => openMenu(e, p.userId, p.name ?? "Player")}>
            <Ic name="more_vert" />
          </button>
        )}
      </div>
    );
  }

  function franchiseRow(f: DetailFranchise) {
    const isBlocked = blocked.has(f.ownerUserId);
    const neutral = isBlocked || f.logoRemoved;
    const owner = f.ownerName ?? f.name;
    return (
      <div className="rrow" key={f.id}>
        <span className="rav sq">
          {neutral ? <Ic name="shield" /> : initials(f.name)}
          {!neutral && f.logoUrl && <img src={f.logoUrl} alt="" loading="lazy" />}
        </span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="t">{f.name}</div>
          <div className="s">{franchiseSubtitle(league!, f, me, isBlocked)}</div>
          {rowActs("franchises", f.id, f.paymentScreenshotUrl, f.leaveRequestedAt, f.name)}
        </div>
        {menuFor(f.ownerUserId, f.ownerDeleted) && (
          <button type="button" className="kb" aria-label={`More for ${f.name}`} onClick={(e) => openMenu(e, f.ownerUserId, owner)}>
            <Ic name="more_vert" />
          </button>
        )}
      </div>
    );
  }

  function rowActs(kind: "players" | "franchises", rowId: string, shotUrl: string | null, leaveAt: string | null, name: string) {
    const shotLink = shotUrl && (
      <button type="button" className="shot" onClick={() => void openShot(kind, rowId, name, shotUrl)}>
        <Ic name="photo_library" />
        View payment screenshot
      </button>
    );
    if (!viewer.isOrganizer) {
      return leaveAt ? (
        <div className="acts">
          <span className="reqleave" style={{ flex: 1 }}>Requested to leave</span>
        </div>
      ) : null;
    }
    if (completed) return shotLink ? <div className="acts">{shotLink}</div> : null;
    if (leaveAt) {
      const approving = busy.has(`${rowId}:approve`);
      const dismissing = busy.has(`${rowId}:dismiss`);
      return (
        <div className="acts">
          <span className="reqleave" style={{ flex: 1 }}>Requested to leave</span>
          <button type="button" className="spill f" disabled={approving || dismissing || !online} onClick={() => void rowAction(kind, rowId, "approve")}>
            Approve leave
          </button>
          <button type="button" className="spill o" disabled={approving || dismissing || !online} onClick={() => void rowAction(kind, rowId, "dismiss")}>
            Dismiss
          </button>
        </div>
      );
    }
    const removing = busy.has(`${rowId}:remove`);
    return (
      <div className="acts">
        <span style={{ flex: 1 }}>{shotLink}</span>
        <button type="button" className="spill r" disabled={removing || !online} onClick={() => void rowAction(kind, rowId, "remove")}>
          {removing ? "Removing…" : "Remove"}
        </button>
      </div>
    );
  }

  /* ---- Action column ---- */

  const sharePair = (
    <div className="ldpair">
      <button type="button" className="pl o" onClick={() => void share()}>
        <Ic name="share" />
        Share
      </button>
      <button type="button" className="pl o" onClick={() => void copy(watchLink(league.id), "Watch link copied")}>
        <Ic name="link" />
        Copy watch link
      </button>
    </div>
  );

  const followPill = (label: string) =>
    signedIn ? (
      <button type="button" className="pl o" disabled={followBusy || !online} aria-pressed={league.following} onClick={() => void toggleFollow()}>
        <Ic name={league.following ? "notifications_active_fill" : "notifications"} className={league.following ? "f" : undefined} />
        {label}
      </button>
    ) : (
      <Link className="pl o" href={signInPath(here)}>
        <Ic name="notifications" />
        {label}
      </Link>
    );

  const auctionPill = (
    <Link className="pl a" href={auctionPath(league.id)}>
      {auction.icon === "dot" ? <span className="dot" /> : <Ic name={auction.icon} />}
      {!signedIn && auction.icon === "gavel" ? "Watch the auction" : auction.label}
    </Link>
  );

  const actions = (
    <div className="ldacts">
      {completed && (
        <p className="lead" style={{ margin: 0, fontSize: 13 }}>
          League completed. Rosters and awards stay visible.
        </p>
      )}
      {league.showHandoverNotice && !handoverHidden && (
        <div className="dnote" role="status">
          <Ic name="admin_panel_settings" />
          <div className="tx">The previous organizer deleted their account. You&apos;re now the organizer of {league.name}.</div>
          <button
            type="button"
            className="x"
            aria-label="Dismiss"
            onClick={() => {
              setHandoverHidden(true);
              void appApi.dismissHandover(league.id);
            }}
          >
            <Ic name="close" />
          </button>
        </div>
      )}
      {viewer.isOrganizer && !completed && (
        <div className="orgmenu">
          <Link className="mrow2" href={`${leaguePath(league.id)}/edit`}>
            <Ic name="edit" />
            Edit league
            <Ic name="chevron_right" className="cv" />
          </Link>
          <Link className="mrow2" href={`${leaguePath(league.id)}/auction-settings`}>
            <Ic name="tune" />
            Auction settings
            <Ic name="chevron_right" className="cv" />
          </Link>
          <Link className="mrow2" href={`${leaguePath(league.id)}/co-organizers`}>
            <Ic name="admin_panel_settings" />
            Manage co-organizers
            <Ic name="chevron_right" className="cv" />
          </Link>
          {live ? (
            <div className="mrow2 na" tabIndex={0} aria-disabled="true">
              <Ic name="task_alt" />
              <div>
                <div className="t1">Mark completed</div>
                <div className="t2">Available once the auction has ended</div>
              </div>
            </div>
          ) : (
            <button type="button" className="mrow2" style={{ width: "100%" }} disabled={!online} onClick={() => setDialog("complete")}>
              <Ic name="task_alt" />
              Mark completed
              <Ic name="chevron_right" className="cv" />
            </button>
          )}
        </div>
      )}
      {viewer.isOrganizer && rowError && (
        <p className="orgerr" role="alert">
          {rowError}
        </p>
      )}
      {visitor && (
        <>
          {visitor.join === "join" ? (
            <Link className="pl p" href={signedIn ? joinPath(league.id) : signInPath(joinPath(league.id))}>
              <Ic name="person_add" />
              Join as Player
            </Link>
          ) : (
            <button type="button" className="pl x" disabled>
              <Ic name="person_off" />
              Registration full
            </button>
          )}
          <div className="ldpair">
            {visitor.claim && (
              <Link className="pl o" href={signedIn ? claimPath(league.id) : signInPath(claimPath(league.id))}>
                <Ic name="shield" />
                Claim a Franchise
              </Link>
            )}
            {followPill(visitor.follow)}
          </div>
          {!signedIn && <p className="disc" style={{ margin: 0 }}>You&apos;ll sign in with your phone number first.</p>}
        </>
      )}
      {memberFollows(league, viewer) && followPill(league.following ? "Following" : "Follow")}
      {sharePair}
      {auctionPill}
    </div>
  );

  const mine = (reg || leavePending) && (
    <div className="ldmine">
      {leavePending ? (
        <div className="notice warn">
          <Ic name="hourglass_top" />
          <div>
            <div className="nt">Requested to leave</div>
            <div className="nb">You stay listed until the organizer approves or dismisses it.</div>
          </div>
        </div>
      ) : (
        reg && (
          <>
            <div className="regcard">
              <Ic name="check_circle_fill" className="f" />
              <div>
                <div className="t">{reg.title}</div>
                <div className="s">{reg.line}</div>
              </div>
            </div>
            <button type="button" className="pl d" disabled={!online} onClick={() => setDialog("leave")}>
              <Ic name="logout" />
              Request to leave
            </button>
          </>
        )
      )}
    </div>
  );

  /* ---- Right column ---- */

  const sections = rosterSections(league, viewer);
  const rosters = (
    <>
      {awards.length > 0 && (
        <>
          <h2 className="sech">Awards</h2>
          <div className="awards">
            {awards.map((a) => (
              <div className="award" key={a.id}>
                <span style={{ color: a.colour, display: "inline-flex" }}>
                  <Ic name={a.icon} className="f" />
                </span>
                <div className="n">{a.name}</div>
                {a.cash && <div className="c">{a.cash}</div>}
                {a.trophy && <div className="tr">Trophy</div>}
              </div>
            ))}
          </div>
        </>
      )}
      {sections.map((k) =>
        k === "players" ? (
          <section key={k} aria-label="Players">
            <h2 className="sech">{viewer.isOrganizer ? `Players · ${league.players.length}` : "Players"}</h2>
            {league.players.length === 0 ? (
              <p className="emptyr">No players yet.</p>
            ) : (
              <div className="roster">{league.players.map(playerRow)}</div>
            )}
          </section>
        ) : (
          <section key={k} aria-label="Franchises">
            <h2 className="sech">{viewer.isOrganizer ? `Franchises · ${league.franchises.length}` : "Franchises"}</h2>
            {league.franchises.length === 0 ? (
              <p className="emptyr">No franchises yet.</p>
            ) : (
              <div className="roster">{league.franchises.map(franchiseRow)}</div>
            )}
          </section>
        ),
      )}
      {!signedIn && (
        <section aria-label="Players">
          <h2 className="sech">Players</h2>
          <p className="disc" style={{ margin: 0 }}>Player names and photos show after you sign in.</p>
        </section>
      )}
      {(links.report || links.block) && (
        <div className="endlinks2">
          {links.report && (
            <button type="button" onClick={() => setReport({ type: "LEAGUE", leagueId: league.id, name: league.name.trim() })}>
              <Ic name="flag" />
              Report league
            </button>
          )}
          {links.block && (
            <button
              type="button"
              onClick={() => {
                setBlockFailed(false);
                setDialog({ block: { userId: league.organizerUserId, name: organizerLabel(league) } });
              }}
            >
              <Ic name="block" />
              Block organizer
            </button>
          )}
        </div>
      )}
    </>
  );

  const logoNeutral = shown.logoRemoved;

  return (
    <Frame signedIn={signedIn} header={header}>
      <div className={`wrap ld${signedIn ? "" : " out"}`}>
        {signedIn && (
          <Link className="txtact ldback" href="/leagues">
            <Ic name="arrow_back" />
            Leagues
          </Link>
        )}
        <div className="bannerh">
          <div className={shown.bannerRemoved ? "img removed" : "img"}>{shown.bannerUrl && !shown.bannerRemoved && <img src={shown.bannerUrl} alt="" />}</div>
          {signedIn && (
            <Link className="bk" href="/leagues" aria-label="Back">
              <Ic name="arrow_back" />
            </Link>
          )}
          <div className="logo64">
            {logoNeutral ? (
              <span className="neutral">
                <Ic name="shield" />
              </span>
            ) : (
              <span className={tone(league.id)}>
                {shortCode(league.name)}
                {shown.logoUrl && <img src={shown.logoUrl} alt="" />}
              </span>
            )}
          </div>
        </div>
        <div className="ldgap" />
        <div className="cols ldcols">
          <div className="ldleft">
            <h1 className="lgname">{league.name.trim()}</h1>
            <div className="facts">
              <div>{facts.ground}</div>
              <div>{facts.area}</div>
              <div>
                {facts.starts}
                <b>{facts.status}</b>
              </div>
            </div>
            {shown.description?.trim() && (
              <p className="desc" style={{ marginBottom: 0 }}>
                {shown.description.trim()}
              </p>
            )}
            {orgBlocked && (
              <div className="blkban ldban">
                <div className="tx">
                  You blocked {organizerLabel(league)}, who organizes this league. Their logo, banner and description are hidden.
                </div>
                <button type="button" disabled={!online} onClick={() => void setBlock(league.organizerUserId, organizerLabel(league), false, false)}>
                  Unblock
                </button>
              </div>
            )}
            {mine}
            {cap && (
              <div className="capfees ldcap">
                <div>
                  <div className="l">Capacity</div>
                  <div className="v">{cap.capacity}</div>
                </div>
                <div>
                  <div className="l">Fees</div>
                  <div className="v">{cap.fees}</div>
                </div>
              </div>
            )}
            {actions}
          </div>
          <div className="ldright">
            <div className="ldrin">{rosters}</div>
          </div>
        </div>
      </div>

      {menu && (
        <RowMenu
          menu={menu}
          isBlocked={blocked.has(menu.userId)}
          onClose={() => setMenu(null)}
          onReport={() => {
            const m = menu;
            setMenu(null);
            setReport({ type: "USER", userId: m.userId, name: m.name, leagueId: league.id });
          }}
          onBlock={() => {
            const m = menu;
            setMenu(null);
            setBlockFailed(false);
            setDialog({ block: { userId: m.userId, name: m.name } });
          }}
          onUnblock={() => {
            const m = menu;
            setMenu(null);
            void setBlock(m.userId, m.name, false, false);
          }}
        />
      )}

      {dialog === "complete" && (
        <Dialog
          title={completeTitle(league.name)}
          onClose={() => !dialogBusy && setDialog(null)}
          actions={
            <>
              <button type="button" disabled={dialogBusy} onClick={() => setDialog(null)}>
                Cancel
              </button>
              <button type="button" disabled={dialogBusy} onClick={() => void markCompleted()}>
                {dialogBusy ? "Completing…" : "Mark completed"}
              </button>
            </>
          }
        >
          <p>{COMPLETE_BODY}</p>
        </Dialog>
      )}

      {dialog === "leave" && (
        <Dialog
          title={LEAVE_TITLE}
          onClose={() => !dialogBusy && setDialog(null)}
          actions={
            <>
              <button type="button" disabled={dialogBusy} onClick={() => setDialog(null)}>
                Cancel
              </button>
              <button type="button" disabled={dialogBusy} onClick={() => void requestLeave()}>
                Send request
              </button>
            </>
          }
        >
          <p>{LEAVE_BODY}</p>
        </Dialog>
      )}

      {dialog && typeof dialog === "object" && (
        <Dialog
          title={`Block ${dialog.block.name}?`}
          onClose={() => !dialogBusy && setDialog(null)}
          actions={
            <>
              <button type="button" disabled={dialogBusy} onClick={() => setDialog(null)}>
                Cancel
              </button>
              <button
                type="button"
                className="solidr"
                disabled={dialogBusy}
                onClick={() => void setBlock(dialog.block.userId, dialog.block.name, true, true)}
              >
                {dialogBusy ? "Blocking…" : blockFailed ? "Try again" : "Block"}
              </button>
            </>
          }
        >
          <p>
            {BLOCK_POINTS.map((line, i) => (
              <span key={line}>
                {i > 0 && <br />}
                {line}
              </span>
            ))}
          </p>
          <p style={{ fontSize: 12.5 }}>{BLOCK_FOOTER}</p>
          {blockFailed && (
            <p style={{ color: "var(--err)" }} role="alert">
              Couldn&apos;t block {firstName(dialog.block.name)}. Check your connection and try again. Nothing has changed yet.
            </p>
          )}
        </Dialog>
      )}

      {report && (
        <ReportSheet
          subject={report}
          onClose={() => {
            setReport(null);
            // "Also block": the snackbar waits for the sheet to close so it isn't hidden behind it.
            const b = reportBlocked.current;
            reportBlocked.current = null;
            if (b) show(`${b.name} blocked`, { ms: 6000, action: { label: "Undo", run: () => void setBlock(b.userId, b.name, false, false) } });
          }}
          onBlocked={(userId, name) => {
            setBlocked((s) => new Set(s).add(userId));
            reportBlocked.current = { userId, name };
          }}
        />
      )}

      {shot && (
        <ScreenshotLightbox title={`Payment screenshot · ${shot.name}`} url={shot.url} onClose={() => setShot(null)} onRefresh={freshShot} />
      )}

      {snack}
    </Frame>
  );
}

/** Signed in: sidebar/rail without the bottom bar (pushed screen). Signed out: detail-tablet's header. */
function Frame({ signedIn, header, children }: { signedIn: boolean; header: React.ReactNode; children: React.ReactNode }) {
  if (signedIn) {
    return (
      <div className="shell" style={{ flex: 1 }}>
        <ShellNav pushed />
        <main className="content" id="main">
          {children}
        </main>
      </div>
    );
  }
  return (
    <div className="page ldpage">
      {header}
      <main id="main">{children}</main>
    </div>
  );
}

function SignedOutHeader() {
  const [next, setNext] = useState("/leagues");
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the current URL is only known in the browser
    setNext(window.location.pathname);
  }, []);
  return (
    <header className="ldhead">
      <Link className="wordmark" href="/" style={{ flex: 1 }}>
        Crichere
      </Link>
      <Link className="btn out" href={signInPath(next)}>
        Sign in
      </Link>
      {PLAY_STORE_URL && (
        <a className="btn pri" href={PLAY_STORE_URL} target="_blank" rel="noopener noreferrer">
          Get the app
        </a>
      )}
    </header>
  );
}

/** Row ⋮ menu (moderation-states R1): the person's name, Report, then Block or Unblock. */
function RowMenu({
  menu,
  isBlocked,
  onClose,
  onReport,
  onBlock,
  onUnblock,
}: {
  menu: Menu;
  isBlocked: boolean;
  onClose: () => void;
  onReport: () => void;
  onBlock: () => void;
  onUnblock: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    ref.current?.querySelector<HTMLElement>("button")?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    const onDown = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && onClose();
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
      previous?.focus?.();
    };
  }, [onClose]);
  return (
    <div ref={ref} className="menuc" role="menu" aria-label={menu.name} style={{ position: "fixed", right: menu.right, ...("top" in menu ? { top: menu.top } : { bottom: menu.bottom }) }}>
      <div className="hd">{menu.name}</div>
      <button type="button" role="menuitem" className="it" onClick={onReport}>
        <Ic name="flag" />
        Report
      </button>
      {isBlocked ? (
        <button type="button" role="menuitem" className="it" onClick={onUnblock}>
          <Ic name="block" />
          Unblock
        </button>
      ) : (
        <button type="button" role="menuitem" className="it r" onClick={onBlock}>
          <Ic name="block" />
          Block
        </button>
      )}
    </div>
  );
}
