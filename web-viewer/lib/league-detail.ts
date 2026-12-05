/**
 * League detail, join and claim rules (docs/WEB-W3.md), ported from the app's LeagueDetailScreen.kt,
 * LeagueDetailViewModel.kt, JoinLeagueScreen.kt, ClaimFranchiseScreen.kt and ModerationUi.kt so the
 * web shows the same blocks, labels and messages for the same league and viewer.
 */
import { BOWLING_LABELS, bowlingApplies, ROLE_LABELS } from "./profile-form";
import { longDate, rupees, shortDate } from "./league-ui";

type Role = "BATSMAN" | "BOWLER" | "ALL_ROUNDER" | "WICKETKEEPER";

export type DetailPlayer = {
  id: string;
  userId: string;
  name: string | null;
  joinedAt: string;
  paymentScreenshotUrl: string | null;
  leaveRequestedAt: string | null;
  playingRole: Role | null;
  deleted: boolean;
  photoUrl: string | null;
  photoRemoved: boolean;
};

export type DetailFranchise = {
  id: string;
  ownerUserId: string;
  ownerName: string | null;
  name: string;
  logoUrl: string | null;
  joinedAt: string;
  paymentScreenshotUrl: string | null;
  leaveRequestedAt: string | null;
  ownerDeleted: boolean;
  logoRemoved: boolean;
};

export type DetailAward = { id: string; name: string; cashAmount: number | null; hasTrophy: boolean; displayOrder: number };

/** The fields of `GET /leagues/{id}` these screens read. */
export type DetailLeague = {
  id: string;
  organizerUserId: string;
  name: string;
  description: string | null;
  logoUrl: string | null;
  bannerUrl: string | null;
  logoRemoved: boolean;
  bannerRemoved: boolean;
  state: string;
  district: string;
  groundName: string;
  startsOn: string;
  format: string | null;
  franchisesRequired: number | null;
  playersRequired: number | null;
  franchiseFee: number | null;
  playerFee: number | null;
  organizerUpiId: string | null;
  status: "ANNOUNCED" | "COMPLETED";
  awards: DetailAward[];
  players: DetailPlayer[];
  franchises: DetailFranchise[];
  coOrganizers: { userId: string }[];
  auctionStatus: "NOT_STARTED" | "IN_PROGRESS" | "COMPLETED";
  following: boolean;
  /** Signed-in callers only. */
  organizerName: string | null;
  organizerDeleted: boolean;
  /** The new main organizer after a handover, until dismissed. */
  showHandoverNotice: boolean;
};

/**
 * `GET /leagues/{id}` as these screens read it. The backend always sends every field; lists and
 * flags still get safe defaults so a short body can't break the page.
 */
export function toDetailLeague(raw: unknown): DetailLeague {
  const l = (raw ?? {}) as Partial<DetailLeague> & Record<string, unknown>;
  const list = <T,>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);
  const num = (v: unknown): number | null => (typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" && !Number.isNaN(Number(v)) ? Number(v) : null);
  const str = (v: unknown): string | null => (typeof v === "string" ? v : null);
  return {
    id: String(l.id ?? ""),
    organizerUserId: String(l.organizerUserId ?? ""),
    name: String(l.name ?? ""),
    description: str(l.description),
    logoUrl: str(l.logoUrl),
    bannerUrl: str(l.bannerUrl),
    logoRemoved: l.logoRemoved === true,
    bannerRemoved: l.bannerRemoved === true,
    state: String(l.state ?? ""),
    district: String(l.district ?? ""),
    groundName: String(l.groundName ?? ""),
    startsOn: String(l.startsOn ?? ""),
    format: str(l.format),
    franchisesRequired: num(l.franchisesRequired),
    playersRequired: num(l.playersRequired),
    franchiseFee: num(l.franchiseFee),
    playerFee: num(l.playerFee),
    organizerUpiId: str(l.organizerUpiId),
    status: l.status === "COMPLETED" ? "COMPLETED" : "ANNOUNCED",
    awards: list<DetailAward>(l.awards).map((a) => ({ ...a, cashAmount: num(a.cashAmount), hasTrophy: a.hasTrophy === true, displayOrder: Number(a.displayOrder ?? 0) })),
    players: list<Partial<DetailPlayer>>(l.players).map((p) => ({
      id: String(p.id ?? ""),
      userId: String(p.userId ?? ""),
      name: str(p.name),
      joinedAt: String(p.joinedAt ?? ""),
      paymentScreenshotUrl: str(p.paymentScreenshotUrl),
      leaveRequestedAt: str(p.leaveRequestedAt),
      playingRole: (p.playingRole ?? null) as DetailPlayer["playingRole"],
      deleted: p.deleted === true,
      photoUrl: str(p.photoUrl),
      photoRemoved: p.photoRemoved === true,
    })),
    franchises: list<Partial<DetailFranchise>>(l.franchises).map((f) => ({
      id: String(f.id ?? ""),
      ownerUserId: String(f.ownerUserId ?? ""),
      ownerName: str(f.ownerName),
      name: String(f.name ?? ""),
      logoUrl: str(f.logoUrl),
      joinedAt: String(f.joinedAt ?? ""),
      paymentScreenshotUrl: str(f.paymentScreenshotUrl),
      leaveRequestedAt: str(f.leaveRequestedAt),
      ownerDeleted: f.ownerDeleted === true,
      logoRemoved: f.logoRemoved === true,
    })),
    coOrganizers: list<{ userId?: unknown }>(l.coOrganizers).map((c) => ({ userId: String(c.userId ?? "") })),
    auctionStatus: l.auctionStatus === "IN_PROGRESS" || l.auctionStatus === "COMPLETED" ? l.auctionStatus : "NOT_STARTED",
    following: l.following === true,
    organizerName: str(l.organizerName),
    organizerDeleted: l.organizerDeleted === true,
    showHandoverNotice: l.showHandoverNotice === true,
  };
}

export const SITE = "https://crichere.com";

export const leaguePath = (id: string) => `/leagues/${encodeURIComponent(id)}`;
/** D18: the live auction viewer. */
export const auctionPath = (id: string) => `${leaguePath(id)}/auction`;
export const joinPath = (id: string) => `${leaguePath(id)}/join`;
export const claimPath = (id: string) => `${leaguePath(id)}/claim`;
export const signInPath = (next: string) => `/sign-in?next=${encodeURIComponent(next)}`;

/** D19: the signed-out page never receives player names or photos. */
export function withoutPlayers<T extends { players: unknown[] }>(league: T): T {
  return { ...league, players: [] };
}

export type Viewer = {
  /** Signed-in user id, or null when signed out. */
  me: string | null;
  isOrganizer: boolean;
  myPlayer: DetailPlayer | null;
  myFranchise: DetailFranchise | null;
};

export function viewerOf(league: DetailLeague, me: string | null): Viewer {
  const isOrganizer = me !== null && (league.organizerUserId === me || league.coOrganizers.some((c) => c.userId === me));
  return {
    me,
    isOrganizer,
    myPlayer: me === null ? null : (league.players.find((p) => p.userId === me) ?? null),
    myFranchise: me === null ? null : (league.franchises.find((f) => f.ownerUserId === me) ?? null),
  };
}

const isFee = (fee: number | null): fee is number => fee !== null && fee > 0;

export const isCompleted = (league: DetailLeague) => league.status === "COMPLETED";
export const auctionLive = (league: DetailLeague) => league.auctionStatus === "IN_PROGRESS";
export const playersFull = (league: DetailLeague) =>
  league.playersRequired !== null && league.players.length >= league.playersRequired;
export const franchisesFull = (league: DetailLeague) =>
  league.franchisesRequired !== null && league.franchises.length >= league.franchisesRequired;

/** "Kakkanad Turf", "Ernakulam, Kerala", then the starts line (bold status rendered by the caller). */
export function factLines(league: DetailLeague): { ground: string; area: string; starts: string; status: string } {
  const starts = `Starts ${longDate(league.startsOn)}${league.format ? ` · ${league.format}` : ""} · `;
  return {
    ground: league.groundName,
    area: `${league.district}, ${league.state}`,
    starts,
    status: isCompleted(league) ? "Completed" : "Announced",
  };
}

/** Join/claim summary row: "Starts 12 Jan · T20". */
export function summaryLine(league: DetailLeague): string {
  return `Starts ${shortDate(league.startsOn)}${league.format ? ` · ${league.format}` : ""}`;
}

/** Capacity and fees card; null when none of the four values is set (the app hides the card). */
export function capacityFees(league: DetailLeague): { capacity: string; fees: string } | null {
  const { franchisesRequired: fr, playersRequired: pr, franchiseFee: ff, playerFee: pf } = league;
  if (fr === null && pr === null && ff === null && pf === null) return null;
  const cap = [fr !== null ? `Franchises: ${fr}` : null, pr !== null ? `Players: ${pr}` : null].filter(Boolean);
  const fees = [ff !== null ? `Franchise ${rupees(ff)}` : null, pf !== null ? `Player ${rupees(pf)}` : null].filter(Boolean);
  return { capacity: cap.length ? cap.join(" · ") : "Open", fees: fees.length ? fees.join(" · ") : "Free" };
}

/** "26 Sep" in the viewer's time zone, from an instant. */
export function dayMonth(instant: string, timeZone?: string): string {
  const date = new Date(instant);
  if (Number.isNaN(date.getTime())) return instant;
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone }).format(date).replace("Sept", "Sep");
}

/** Registered card for a member who isn't an organizer (player row wins over a franchise). */
export function registeredCard(league: DetailLeague, viewer: Viewer, timeZone?: string): { title: string; line: string } | null {
  if (viewer.isOrganizer || isCompleted(league)) return null;
  const row = viewer.myPlayer ?? viewer.myFranchise;
  if (!row) return null;
  const fee = viewer.myPlayer ? league.playerFee : league.franchiseFee;
  const title = viewer.myPlayer ? "You're registered" : `You own ${viewer.myFranchise!.name}`;
  const day = dayMonth(row.joinedAt, timeZone);
  const line = row.paymentScreenshotUrl && isFee(fee) ? `Paid ${rupees(fee)} · proof sent ${day}` : `Joined ${day}`;
  return { title, line };
}

/** The member's own pending leave request (drawn boards don't show this state yet, D22). */
export function myLeavePending(viewer: Viewer): boolean {
  return Boolean((viewer.myPlayer ?? viewer.myFranchise)?.leaveRequestedAt);
}

export type VisitorActions = {
  join: "join" | "full";
  claim: boolean;
  follow: "Follow" | "Following" | "Follow for updates";
};

/** Join / Claim / Follow for someone without a row in an active league; null otherwise. */
export function visitorActions(league: DetailLeague, viewer: Viewer): VisitorActions | null {
  if (viewer.isOrganizer || isCompleted(league) || viewer.myPlayer || viewer.myFranchise) return null;
  return {
    join: playersFull(league) ? "full" : "join",
    claim: !franchisesFull(league),
    follow: followLabel(league),
  };
}

export function followLabel(league: DetailLeague): VisitorActions["follow"] {
  if (league.following) return "Following";
  return playersFull(league) && franchisesFull(league) ? "Follow for updates" : "Follow";
}

/** Members (not organizers) of an active league keep only the follow pill. */
export function memberFollows(league: DetailLeague, viewer: Viewer): boolean {
  return !viewer.isOrganizer && !isCompleted(league) && (viewer.myPlayer !== null || viewer.myFranchise !== null);
}

export function auctionButton(league: DetailLeague): { label: string; icon: "gavel" | "leaderboard" | "dot" } {
  if (isCompleted(league)) return { label: "Auction results", icon: "leaderboard" };
  if (auctionLive(league)) return { label: "Live Auction · in progress", icon: "dot" };
  return { label: "Live Auction", icon: "gavel" };
}

/** Awards by display order; icon by position (0 trophy, 1 medal, the rest a star). */
export function awardTiles(league: DetailLeague) {
  const colours = ["#b8860b", "#8a948c", "#1b5e20"];
  const icons = ["trophy_fill", "military_tech_fill", "star_fill"] as const;
  return [...league.awards]
    .sort((a, b) => a.displayOrder - b.displayOrder)
    .map((award, i) => ({
      id: award.id,
      name: award.name,
      cash: award.cashAmount !== null ? `Cash ${rupees(award.cashAmount)}` : null,
      trophy: award.hasTrophy,
      icon: icons[Math.min(i, 2)],
      colour: colours[Math.min(i, 2)],
    }));
}

export function playerSubtitle(league: DetailLeague, player: DetailPlayer, blocked: boolean): string {
  return [
    player.playingRole ? ROLE_LABELS[player.playingRole] : null,
    player.paymentScreenshotUrl && isFee(league.playerFee) ? `paid ${rupees(league.playerFee)}` : null,
    blocked ? "Blocked" : null,
  ]
    .filter(Boolean)
    .join(" · ");
}

export function franchiseSubtitle(league: DetailLeague, franchise: DetailFranchise, me: string | null, blocked: boolean): string {
  const owner = `Owner: ${franchise.ownerName ?? "Unknown"}${franchise.ownerUserId === me ? " (you)" : ""}`;
  return [
    owner,
    franchise.paymentScreenshotUrl && isFee(league.franchiseFee) ? `paid ${rupees(league.franchiseFee)}` : null,
    blocked ? "Blocked" : null,
  ]
    .filter(Boolean)
    .join(" · ");
}

export const playerTitle = (player: DetailPlayer, me: string | null) =>
  `${player.name ?? "Player"}${player.userId === me ? " (you)" : ""}`;

/** Section order: organizers see Players · n then Franchises · n; others Franchises then Players. */
export function rosterSections(league: DetailLeague, viewer: Viewer): ("players" | "franchises")[] {
  if (viewer.isOrganizer) return ["players", "franchises"];
  return (["franchises", "players"] as const).filter((k) => league[k].length > 0);
}

/** First word with its first letter capitalised ("joseph mathew" → "Joseph"). */
export function firstName(name: string | null | undefined): string {
  const first = (name ?? "").trim().split(/\s+/)[0] ?? "";
  return first ? first[0].toUpperCase() + first.slice(1) : "";
}

/** Share sheet text (LeagueDetailScreen.kt). */
export function shareText(league: Pick<DetailLeague, "id" | "name" | "district">): { title: string; text: string; url: string } {
  const url = `${SITE}${leaguePath(league.id)}`;
  return {
    title: league.name.trim(),
    text: `Join ${league.name.trim()} on Crichere · ${league.district.trim()} · watch the player auction live`,
    url,
  };
}

export const watchLink = (id: string) => `${SITE}${auctionPath(id)}`;

/**
 * `upi://pay` link for the fee. Every value is encoded (WEB-W3 gap 8; the app leaves `pa` raw), so a
 * UPI ID or league name can't add or override parameters. `am` as a plain amount ("500", "499.5").
 */
export function upiLink(upiId: string, leagueName: string, fee: number, kind: "Player" | "Franchise"): string {
  const params = new URLSearchParams({
    pa: upiId.trim(),
    pn: leagueName.trim(),
    am: String(fee),
    tn: `${kind} fee for ${leagueName.trim()}`,
    cu: "INR",
  });
  return `upi://pay?${params.toString().replace(/\+/g, "%20")}`;
}

/* ---- Messages ---- */

export type Problem = { title: string; detail: string };

const TRY_LATER: Problem = { title: "Too many attempts.", detail: "Wait a few minutes, then try again." };

export function joinProblem(code: string): Problem {
  switch (code) {
    case "CAPACITY_FULL":
      return { title: "Registration is full.", detail: "This league isn't taking more players." };
    case "LEAGUE_COMPLETED":
      return { title: "This league has ended.", detail: "It isn't taking new players." };
    case "ALREADY_JOINED":
      return { title: "You've already joined.", detail: "You're on this league's player list." };
    case "RATE_LIMIT_EXCEEDED":
      return TRY_LATER;
    default:
      return { title: "Couldn't join.", detail: "Check your connection and try again." };
  }
}

export function claimProblem(code: string): Problem {
  switch (code) {
    case "CAPACITY_FULL":
      return { title: "All franchise slots are taken.", detail: "This league has no franchises left to claim." };
    case "LEAGUE_COMPLETED":
      return { title: "This league has ended.", detail: "It isn't taking new franchises." };
    case "RATE_LIMIT_EXCEEDED":
      return TRY_LATER;
    default:
      return { title: "Couldn't claim a franchise.", detail: "Check your connection and try again." };
  }
}

export const LOGO_UPLOAD_PROBLEM: Problem = { title: "Couldn't upload the logo.", detail: "Check your connection and try again." };
export const JOIN_NEEDS_PROOF = "Attach a payment screenshot to join.";
export const CLAIM_NEEDS_PROOF = "Attach a payment screenshot to claim a franchise.";
export const FRANCHISE_NAME_MAX = 60;
export const FRANCHISE_NAME_REQUIRED = "Enter a franchise name";

export type CompleteOutcome = { message: string; action: "retry" | "auction" | null; sticky: boolean };

/** Mark completed result snack (LeagueDetailScreen.kt). `code` is null on success, "NETWORK" offline. */
export function completeOutcome(code: string | null): CompleteOutcome {
  if (code === null) return { message: "League marked completed", action: null, sticky: false };
  if (code === "NETWORK")
    return { message: "Couldn't complete the league. Check your connection and try again.", action: "retry", sticky: true };
  if (code === "AUCTION_IN_PROGRESS")
    return { message: "The auction is running. End it before marking the league completed.", action: "auction", sticky: true };
  return { message: "Couldn't complete the league right now. Try again later.", action: null, sticky: false };
}

/**
 * Organizer row actions (remove, approve, dismiss). The app shows the raw exception text here; the
 * web says what happened instead (WEB-W3 adaptations).
 */
export function organizerActionError(code: string): string {
  switch (code) {
    case "AUCTION_ALREADY_STARTED":
      return "The auction has started, so the rosters can't change now.";
    case "NO_LEAVE_REQUEST_PENDING":
      return "That leave request was already handled.";
    case "NETWORK":
      return "That action couldn't be completed. Check your connection and try again.";
    default:
      return "That action couldn't be completed. Please try again.";
  }
}

/* ---- Report and block (ModerationUi.kt) ---- */

export type ReportReason =
  | "INAPPROPRIATE_IMAGE"
  | "HATE_OR_HARASSMENT"
  | "IMPERSONATION"
  | "UNDER_18"
  | "SPAM_OR_MISLEADING"
  | "BETTING_OR_GAMBLING"
  | "FAKE_OR_SCAM_LEAGUE"
  | "SOMETHING_ELSE";

export const PERSON_REASONS: { value: ReportReason; label: string }[] = [
  { value: "INAPPROPRIATE_IMAGE", label: "Inappropriate photo or logo" },
  { value: "HATE_OR_HARASSMENT", label: "Hate or harassment" },
  { value: "IMPERSONATION", label: "Pretending to be someone else" },
  { value: "UNDER_18", label: "Under 18" },
  { value: "SPAM_OR_MISLEADING", label: "Spam or misleading" },
  { value: "BETTING_OR_GAMBLING", label: "Betting or gambling" },
  { value: "SOMETHING_ELSE", label: "Something else" },
];

export const LEAGUE_REASONS: { value: ReportReason; label: string }[] = [
  { value: "INAPPROPRIATE_IMAGE", label: "Inappropriate image or text" },
  { value: "HATE_OR_HARASSMENT", label: "Hate or harassment" },
  { value: "BETTING_OR_GAMBLING", label: "Betting or gambling" },
  { value: "FAKE_OR_SCAM_LEAGUE", label: "Fake or scam league" },
  { value: "SOMETHING_ELSE", label: "Something else" },
];

export const BLOCK_POINTS = [
  "Their photo and uploads are hidden from you.",
  "Leagues they organize leave your dashboard, unless you've joined them.",
  "Their name still appears in leagues you share, so results stay correct.",
  "They aren't told.",
];
export const BLOCK_FOOTER = "You can both still join the same leagues. Unblock any time from My Profile.";

export const LEAVE_TITLE = "Request to leave?";
export const LEAVE_BODY =
  "The organizer can approve or dismiss it. Any refund is between you and the organizer; Crichere doesn't handle payments.";

export const completeTitle = (name: string) => `Mark ${name.trim()} as completed?`;
export const COMPLETE_BODY =
  "This can't be undone. Rosters, auction results and awards stay visible to everyone. Nobody can join, edit the league or run the auction again.";

/** Web copy uses an em dash (W3 canvas note); the app still writes "--". */
export const PAYMENT_DISCLAIMER =
  "Crichere doesn't process payment or handle refunds/disputes — that's between you and the organizer directly.";

/** "Role: All-rounder · Right-hand · Right-arm medium" (join boards; the app stops after the batting hand). */
export function joiningAsLine(
  role: Role | null,
  batting: "RIGHT_HAND" | "LEFT_HAND" | null,
  bowling: keyof typeof BOWLING_LABELS | null,
): string {
  if (!role) return "Role: Not set";
  const parts = [
    ROLE_LABELS[role],
    batting === "LEFT_HAND" ? "Left-hand" : batting === "RIGHT_HAND" ? "Right-hand" : null,
    bowling && bowlingApplies(role) ? BOWLING_LABELS[bowling] : null,
  ];
  return `Role: ${parts.filter(Boolean).join(" · ")}`;
}

/* ---- W3b: blocked organizer, end links, report (ModerationUi.kt, LeagueDetailScreen.kt) ---- */

/** The organizer's name as the app shows it ("this organizer" when the server sent none). */
export const organizerLabel = (league: DetailLeague) => league.organizerName ?? "this organizer";

/** R9a: someone who blocked the organizer and has no row and no role sees only the notice. */
export function hiddenByBlock(league: DetailLeague, viewer: Viewer, blocked: ReadonlySet<string>): boolean {
  return blocked.has(league.organizerUserId) && !viewer.isOrganizer && !viewer.myPlayer && !viewer.myFranchise;
}

/** R9a body: "Vivek Nair organizes…", or "This person organizes…" without a name. */
export function blockedNoticeBody(league: DetailLeague): string {
  const name = organizerLabel(league);
  const lead = (name[0].toUpperCase() + name.slice(1)).replace("This organizer", "This person");
  return `${lead} organizes this league. While they're blocked, its details stay hidden from you. They haven't been told.`;
}

/** R9b: a member keeps the league, without the organizer's logo, banner and description. */
export function withoutOrganizerUploads(league: DetailLeague): DetailLeague {
  return {
    ...league,
    logoUrl: null,
    bannerUrl: null,
    description: null,
    logoRemoved: league.logoRemoved || league.logoUrl !== null,
    bannerRemoved: league.bannerRemoved || league.bannerUrl !== null,
  };
}

/** End of page: "Report league" for signed-in non-organizers; "Block organizer" unless it's you or already blocked. */
export function endLinks(league: DetailLeague, viewer: Viewer, blocked: ReadonlySet<string>): { report: boolean; block: boolean } {
  if (viewer.me === null) return { report: false, block: false };
  return {
    report: !viewer.isOrganizer,
    block: viewer.me !== league.organizerUserId && !league.organizerDeleted && !blocked.has(league.organizerUserId),
  };
}

export type ReportSubject =
  | { type: "USER"; userId: string; name: string; leagueId: string }
  | { type: "LEAGUE"; leagueId: string; name: string };

export const MAX_REPORT_DETAILS = 500;

/** The `POST /reports` body; details trimmed, blank sent as null. */
export function reportBody(subject: ReportSubject, reason: ReportReason, details: string) {
  const text = details.trim() || null;
  return subject.type === "USER"
    ? { targetType: "USER" as const, targetUserId: subject.userId, contextLeagueId: subject.leagueId, reason, details: text }
    : { targetType: "LEAGUE" as const, targetLeagueId: subject.leagueId, reason, details: text };
}

/** Something else needs a few words; everything else can be sent bare. */
export const canSendReport = (reason: ReportReason | null, details: string) =>
  reason !== null && (reason !== "SOMETHING_ELSE" || details.trim() !== "");

export function reportSentLine(subject: ReportSubject): string {
  return subject.type === "LEAGUE"
    ? "The organizer won't be told who reported this league. If something breaks our rules, we'll remove it."
    : `${firstName(subject.name)} won't be told who reported them. If something breaks our rules, we'll remove it.`;
}
