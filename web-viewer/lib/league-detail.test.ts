import { describe, expect, it } from "vitest";
import {
  auctionButton,
  awardTiles,
  capacityFees,
  claimProblem,
  completeOutcome,
  factLines,
  firstName,
  franchiseSubtitle,
  joiningAsLine,
  joinProblem,
  memberFollows,
  playerSubtitle,
  playerTitle,
  registeredCard,
  rosterSections,
  shareText,
  signInPath,
  summaryLine,
  toDetailLeague,
  blockedNoticeBody,
  canSendReport,
  endLinks,
  hiddenByBlock,
  reportBody,
  reportSentLine,
  withoutOrganizerUploads,
  upiLink,
  viewerOf,
  visitorActions,
  watchLink,
  withoutPlayers,
  type DetailFranchise,
  type DetailLeague,
  type DetailPlayer,
} from "./league-detail";

const player = (over: Partial<DetailPlayer> = {}): DetailPlayer => ({
  id: "p1",
  userId: "u-player",
  name: "Arjun Menon",
  joinedAt: "2026-09-26T10:00:00Z",
  paymentScreenshotUrl: null,
  leaveRequestedAt: null,
  playingRole: "ALL_ROUNDER",
  deleted: false,
  photoUrl: null,
  photoRemoved: false,
  ...over,
});

const franchise = (over: Partial<DetailFranchise> = {}): DetailFranchise => ({
  id: "f1",
  ownerUserId: "u-owner",
  ownerName: "Anil Kumar",
  name: "Kochi Tuskers",
  logoUrl: null,
  joinedAt: "2026-09-20T10:00:00Z",
  paymentScreenshotUrl: null,
  leaveRequestedAt: null,
  ownerDeleted: false,
  logoRemoved: false,
  ...over,
});

const league = (over: Partial<DetailLeague> = {}): DetailLeague => ({
  id: "kpl",
  organizerUserId: "u-org",
  name: "Kochi Premier League ",
  description: null,
  logoUrl: null,
  bannerUrl: null,
  logoRemoved: false,
  bannerRemoved: false,
  state: "Kerala",
  district: "Ernakulam",
  groundName: "Kakkanad Turf",
  startsOn: "2027-01-12",
  format: "T20",
  franchisesRequired: 8,
  playersRequired: 96,
  franchiseFee: 5000,
  playerFee: 500,
  organizerUpiId: "kplkochi@okaxis",
  status: "ANNOUNCED",
  awards: [],
  players: [],
  franchises: [],
  coOrganizers: [],
  auctionStatus: "NOT_STARTED",
  following: false,
  organizerName: "Vivek Nair",
  organizerDeleted: false,
  showHandoverNotice: false,
  ...over,
});

describe("viewerOf", () => {
  it("treats the main organizer and co-organizers as organizers", () => {
    const l = league({ coOrganizers: [{ userId: "u-co" }] });
    expect(viewerOf(l, "u-org").isOrganizer).toBe(true);
    expect(viewerOf(l, "u-co").isOrganizer).toBe(true);
    expect(viewerOf(l, "u-x").isOrganizer).toBe(false);
    expect(viewerOf(l, null).isOrganizer).toBe(false);
  });

  it("finds my player row and my franchise", () => {
    const l = league({ players: [player()], franchises: [franchise()] });
    expect(viewerOf(l, "u-player").myPlayer?.id).toBe("p1");
    expect(viewerOf(l, "u-owner").myFranchise?.id).toBe("f1");
    expect(viewerOf(l, null).myPlayer).toBeNull();
  });
});

describe("page lines", () => {
  it("builds the facts, summary and capacity lines", () => {
    expect(factLines(league())).toEqual({
      ground: "Kakkanad Turf",
      area: "Ernakulam, Kerala",
      starts: "Starts 12 Jan 2027 · T20 · ",
      status: "Announced",
    });
    expect(factLines(league({ status: "COMPLETED", format: null })).starts).toBe("Starts 12 Jan 2027 · ");
    expect(summaryLine(league())).toBe("Starts 12 Jan · T20");
    expect(capacityFees(league())).toEqual({ capacity: "Franchises: 8 · Players: 96", fees: "Franchise ₹5,000 · Player ₹500" });
  });

  it("says Open and Free, and hides the card when nothing is set", () => {
    expect(capacityFees(league({ franchisesRequired: null, playersRequired: null, franchiseFee: 5000, playerFee: null }))).toEqual({
      capacity: "Open",
      fees: "Franchise ₹5,000",
    });
    expect(capacityFees(league({ franchisesRequired: 4, playersRequired: null, franchiseFee: null, playerFee: null }))?.fees).toBe("Free");
    expect(capacityFees(league({ franchisesRequired: null, playersRequired: null, franchiseFee: null, playerFee: null }))).toBeNull();
  });
});

describe("actions", () => {
  it("offers join, claim and follow to a visitor", () => {
    expect(visitorActions(league(), viewerOf(league(), "u-x"))).toEqual({ join: "join", claim: true, follow: "Follow" });
  });

  it("shows full states and Follow for updates", () => {
    const l = league({ playersRequired: 1, franchisesRequired: 1, players: [player()], franchises: [franchise()] });
    expect(visitorActions(l, viewerOf(l, "u-x"))).toEqual({ join: "full", claim: false, follow: "Follow for updates" });
    expect(visitorActions({ ...l, following: true }, viewerOf(l, "u-x"))?.follow).toBe("Following");
  });

  it("gives members only the follow pill, and nothing to organizers or on a completed league", () => {
    const l = league({ players: [player()] });
    expect(visitorActions(l, viewerOf(l, "u-player"))).toBeNull();
    expect(memberFollows(l, viewerOf(l, "u-player"))).toBe(true);
    expect(visitorActions(l, viewerOf(l, "u-org"))).toBeNull();
    expect(memberFollows(l, viewerOf(l, "u-org"))).toBe(false);
    const done = league({ status: "COMPLETED" });
    expect(visitorActions(done, viewerOf(done, "u-x"))).toBeNull();
  });

  it("labels the auction button by state", () => {
    expect(auctionButton(league()).label).toBe("Live Auction");
    expect(auctionButton(league({ auctionStatus: "IN_PROGRESS" })).label).toBe("Live Auction · in progress");
    expect(auctionButton(league({ status: "COMPLETED", auctionStatus: "COMPLETED" })).label).toBe("Auction results");
  });
});

describe("registeredCard", () => {
  it("shows paid with proof, otherwise joined", () => {
    const paid = league({ players: [player({ paymentScreenshotUrl: "https://s3/x" })] });
    expect(registeredCard(paid, viewerOf(paid, "u-player"), "Asia/Kolkata")).toEqual({
      title: "You're registered",
      line: "Paid ₹500 · proof sent 26 Sep",
    });
    const free = league({ playerFee: null, players: [player({ paymentScreenshotUrl: null })] });
    expect(registeredCard(free, viewerOf(free, "u-player"), "Asia/Kolkata")?.line).toBe("Joined 26 Sep");
  });

  it("names my franchise, and prefers the player row", () => {
    const l = league({ franchises: [franchise({ ownerUserId: "u-player" })] });
    expect(registeredCard(l, viewerOf(l, "u-player"), "UTC")?.title).toBe("You own Kochi Tuskers");
    const both = league({ players: [player()], franchises: [franchise({ ownerUserId: "u-player" })] });
    expect(registeredCard(both, viewerOf(both, "u-player"), "UTC")?.title).toBe("You're registered");
  });

  it("is hidden for organizers, visitors and completed leagues", () => {
    const l = league({ players: [player({ userId: "u-org" })] });
    expect(registeredCard(l, viewerOf(l, "u-org"))).toBeNull();
    expect(registeredCard(l, viewerOf(l, "u-x"))).toBeNull();
    const done = league({ status: "COMPLETED", players: [player()] });
    expect(registeredCard(done, viewerOf(done, "u-player"))).toBeNull();
  });
});

describe("rosters", () => {
  it("orders sections by role and drops empty ones for non-organizers", () => {
    const l = league({ players: [player()] });
    expect(rosterSections(l, viewerOf(l, "u-org"))).toEqual(["players", "franchises"]);
    expect(rosterSections(l, viewerOf(l, "u-x"))).toEqual(["players"]);
    const both = league({ players: [player()], franchises: [franchise()] });
    expect(rosterSections(both, viewerOf(both, null))).toEqual(["franchises", "players"]);
  });

  it("writes row titles and subtitles", () => {
    const l = league();
    expect(playerTitle(player(), "u-player")).toBe("Arjun Menon (you)");
    expect(playerTitle(player({ name: null }), null)).toBe("Player");
    expect(playerSubtitle(l, player({ paymentScreenshotUrl: "https://x" }), false)).toBe("All-rounder · paid ₹500");
    expect(playerSubtitle(l, player({ playingRole: null }), true)).toBe("Blocked");
    expect(franchiseSubtitle(l, franchise({ paymentScreenshotUrl: "https://x" }), null, false)).toBe(
      "Owner: Anil Kumar · paid ₹5,000",
    );
    expect(franchiseSubtitle(l, franchise({ ownerName: null }), "u-owner", true)).toBe("Owner: Unknown (you) · Blocked");
  });

  it("sorts awards and picks icons by position", () => {
    const tiles = awardTiles(
      league({
        awards: [
          { id: "c", name: "Man of the Series", cashAmount: 2500, hasTrophy: false, displayOrder: 2 },
          { id: "a", name: "Winner", cashAmount: 25000, hasTrophy: true, displayOrder: 0 },
          { id: "b", name: "Runner-up", cashAmount: null, hasTrophy: true, displayOrder: 1 },
          { id: "d", name: "Best bowler", cashAmount: null, hasTrophy: false, displayOrder: 3 },
        ],
      }),
    );
    expect(tiles.map((t) => [t.name, t.icon, t.cash, t.trophy])).toEqual([
      ["Winner", "trophy_fill", "Cash ₹25,000", true],
      ["Runner-up", "military_tech_fill", null, true],
      ["Man of the Series", "star_fill", "Cash ₹2,500", false],
      ["Best bowler", "star_fill", null, false],
    ]);
  });
});

describe("links", () => {
  it("encodes every UPI parameter so none can be added or overridden", () => {
    const link = upiLink("evil@upi&am=1", "A&B League", 500, "Player");
    const params = new URL(link.replace("upi://pay", "https://x/pay")).searchParams;
    expect(link.startsWith("upi://pay?")).toBe(true);
    expect(params.get("pa")).toBe("evil@upi&am=1");
    expect(params.getAll("am")).toEqual(["500"]);
    expect(params.get("pn")).toBe("A&B League");
    expect(params.get("tn")).toBe("Player fee for A&B League");
    expect(params.get("cu")).toBe("INR");
    expect(link).not.toContain("+");
  });

  it("builds the share, watch and sign-in links", () => {
    expect(shareText(league())).toEqual({
      title: "Kochi Premier League",
      text: "Join Kochi Premier League on Crichere · Ernakulam · watch the player auction live",
      url: "https://crichere.com/leagues/kpl",
    });
    expect(watchLink("kpl")).toBe("https://crichere.com/leagues/kpl/auction");
    expect(signInPath("/leagues/kpl/join")).toBe("/sign-in?next=%2Fleagues%2Fkpl%2Fjoin");
  });

  it("drops players for the signed-out page", () => {
    const l = league({ players: [player()], franchises: [franchise()] });
    expect(withoutPlayers(l).players).toEqual([]);
    expect(withoutPlayers(l).franchises).toHaveLength(1);
  });
});

describe("messages", () => {
  it("maps join and claim errors", () => {
    expect(joinProblem("CAPACITY_FULL").title).toBe("Registration is full.");
    expect(joinProblem("ALREADY_JOINED").detail).toBe("You're on this league's player list.");
    expect(joinProblem("AUCTION_ALREADY_STARTED").title).toBe("Couldn't join.");
    expect(claimProblem("CAPACITY_FULL").title).toBe("All franchise slots are taken.");
    expect(claimProblem("RATE_LIMIT_EXCEEDED").title).toBe("Too many attempts.");
  });

  it("maps mark completed results", () => {
    expect(completeOutcome(null)).toEqual({ message: "League marked completed", action: null, sticky: false });
    expect(completeOutcome("NETWORK").action).toBe("retry");
    expect(completeOutcome("AUCTION_IN_PROGRESS")).toEqual({
      message: "The auction is running. End it before marking the league completed.",
      action: "auction",
      sticky: true,
    });
    expect(completeOutcome("ACCESS_DENIED").message).toBe("Couldn't complete the league right now. Try again later.");
  });

  it("writes names and the joining-as line", () => {
    expect(firstName("joseph mathew")).toBe("Joseph");
    expect(firstName(null)).toBe("");
    expect(joiningAsLine("ALL_ROUNDER", "RIGHT_HAND", "RIGHT_ARM_MEDIUM")).toBe("Role: All-rounder · Right-hand · Right-arm medium");
    expect(joiningAsLine("BATSMAN", "LEFT_HAND", "RIGHT_ARM_MEDIUM")).toBe("Role: Batsman · Left-hand");
    expect(joiningAsLine(null, null, null)).toBe("Role: Not set");
  });
});

describe("toDetailLeague", () => {
  it("fills safe defaults for a short body and reads decimal strings as numbers", () => {
    const l = toDetailLeague({ id: "x", name: "X", players: [{ id: "p", name: "P" }], playerFee: "500.00", auctionStatus: "IN_PROGRESS" });
    expect(l.awards).toEqual([]);
    expect(l.coOrganizers).toEqual([]);
    expect(l.franchises).toEqual([]);
    expect(l.players[0]).toMatchObject({ id: "p", name: "P", paymentScreenshotUrl: null, deleted: false });
    expect(l.playerFee).toBe(500);
    expect(l.status).toBe("ANNOUNCED");
    expect(l.auctionStatus).toBe("IN_PROGRESS");
    expect(viewerOf(l, "u").isOrganizer).toBe(false);
  });
});

describe("W3b: blocked organizer, end links, report", () => {
  const l = league({ players: [player()], logoUrl: "https://x/l.jpg", description: "Desc" });
  const blocked = new Set(["u-org"]);

  it("hides the league from a non-member who blocked the organizer, not from members or organizers", () => {
    expect(hiddenByBlock(l, viewerOf(l, "u-x"), blocked)).toBe(true);
    expect(hiddenByBlock(l, viewerOf(l, "u-player"), blocked)).toBe(false);
    expect(hiddenByBlock(l, viewerOf(l, "u-x"), new Set())).toBe(false);
    const co = league({ coOrganizers: [{ userId: "u-co" }] });
    expect(hiddenByBlock(co, viewerOf(co, "u-co"), blocked)).toBe(false);
  });

  it("writes the notice body and strips the organizer's uploads for members", () => {
    expect(blockedNoticeBody(l)).toBe(
      "Vivek Nair organizes this league. While they're blocked, its details stay hidden from you. They haven't been told.",
    );
    expect(blockedNoticeBody(league({ organizerName: null }))).toMatch(/^This person organizes this league\./);
    const m = withoutOrganizerUploads(l);
    expect([m.logoUrl, m.description, m.logoRemoved]).toEqual([null, null, true]);
  });

  it("shows end links by role", () => {
    expect(endLinks(l, viewerOf(l, null), new Set())).toEqual({ report: false, block: false });
    expect(endLinks(l, viewerOf(l, "u-x"), new Set())).toEqual({ report: true, block: true });
    expect(endLinks(l, viewerOf(l, "u-x"), blocked)).toEqual({ report: true, block: false });
    expect(endLinks(l, viewerOf(l, "u-org"), new Set())).toEqual({ report: false, block: false });
    const co = league({ coOrganizers: [{ userId: "u-co" }] });
    expect(endLinks(co, viewerOf(co, "u-co"), new Set())).toEqual({ report: false, block: true });
    expect(endLinks(league({ organizerDeleted: true }), viewerOf(l, "u-x"), new Set()).block).toBe(false);
  });

  it("builds the report body and gates Something else", () => {
    const person = { type: "USER" as const, userId: "u-j", name: "Joseph Mathew", leagueId: "kpl" };
    expect(reportBody(person, "HATE_OR_HARASSMENT", "   ")).toEqual({
      targetType: "USER",
      targetUserId: "u-j",
      contextLeagueId: "kpl",
      reason: "HATE_OR_HARASSMENT",
      details: null,
    });
    expect(reportBody({ type: "LEAGUE", leagueId: "kpl", name: "KPL" }, "FAKE_OR_SCAM_LEAGUE", " scam ")).toEqual({
      targetType: "LEAGUE",
      targetLeagueId: "kpl",
      reason: "FAKE_OR_SCAM_LEAGUE",
      details: "scam",
    });
    expect(canSendReport("SOMETHING_ELSE", " ")).toBe(false);
    expect(canSendReport("SOMETHING_ELSE", "why")).toBe(true);
    expect(canSendReport(null, "x")).toBe(false);
    expect(reportSentLine(person)).toBe("Joseph won't be told who reported them. If something breaks our rules, we'll remove it.");
  });
});
