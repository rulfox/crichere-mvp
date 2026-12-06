/**
 * Mock backend for W3 (docs/WEB-W3.md): league detail with membership, join, claim, follow, leave
 * requests, remove, mark completed and blocks. Leagues have ids starting `w3-`; state is in memory and
 * `/__mock/w3-reset` puts it back.
 *
 * Users (the auth mock's userId is `user-+91<phone>`):
 *   +919876500030  organizer of every w3- league
 *   +919876500031  Arjun Menon, a paid player in w3-kpl (registered card, request to leave)
 *   anyone else    a visitor
 * Like the real backend, payment screenshot links and leave requests reach only the main organizer
 * and the row's own user; `organizerName` only signed-in callers.
 */
import { profileOf } from "./mock-app.mjs";

const ORG = "user-+919876500030";
const MEMBER = "user-+919876500031";

function base(id, name, extra = {}) {
  return {
    id,
    organizerUserId: ORG,
    name,
    description: "Corporate and club teams from across Ernakulam. Tennis-ball T20, weekend matches.",
    logoUrl: null,
    bannerUrl: null,
    logoRemoved: false,
    bannerRemoved: false,
    country: "India",
    state: "Kerala",
    district: "Ernakulam",
    groundId: `g-${id}`,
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
    auctionBasePrice: null,
    auctionPurse: null,
    auctionSquadMin: null,
    auctionSquadMax: null,
    auctionBidIncrement: null,
    auctionBidRanges: [],
    auctionSquadMaxWarning: false,
    coOrganizers: [],
    auctionScheduledAt: null,
    auctionStatus: "NOT_STARTED",
    organizerHandoverAt: null,
    showHandoverNotice: false,
    organizerName: "Vivek Nair",
    organizerDeleted: false,
    following: false,
    ...extra,
  };
}

const shot = (origin) => `${origin}/mock-assets/logo.png`;

function player(id, userId, name, role, extra = {}) {
  return {
    id,
    userId,
    name,
    joinedAt: "2026-09-26T10:00:00Z",
    paymentScreenshotUrl: null,
    leaveRequestedAt: null,
    playingRole: role,
    deleted: false,
    photoUrl: null,
    photoRemoved: false,
    ...extra,
  };
}

function franchise(id, ownerUserId, ownerName, name, extra = {}) {
  return {
    id,
    ownerUserId,
    ownerName,
    name,
    logoUrl: null,
    joinedAt: "2026-09-20T10:00:00Z",
    paymentScreenshotUrl: null,
    leaveRequestedAt: null,
    ownerDeleted: false,
    logoRemoved: false,
    ...extra,
  };
}

function fresh(origin) {
  const awards = [
    { id: "a1", name: "Winner", cashAmount: 25000, hasTrophy: true, displayOrder: 0 },
    { id: "a2", name: "Runner-up", cashAmount: 10000, hasTrophy: true, displayOrder: 1 },
    { id: "a3", name: "Man of the Series", cashAmount: 2500, hasTrophy: false, displayOrder: 2 },
  ];
  const players = () => [
    player("p-arjun", MEMBER, "Arjun Menon", "ALL_ROUNDER", { paymentScreenshotUrl: shot(origin) }),
    player("p-sanju", "u-sanju", "Sanju Krishnan", "BATSMAN", { paymentScreenshotUrl: shot(origin), leaveRequestedAt: "2026-10-01T09:00:00Z" }),
    player("p-fahad", "u-fahad", "Fahad Rahman", "BOWLER"),
    player("p-deepak", "u-deepak", "Deepak Joseph", "WICKETKEEPER", { paymentScreenshotUrl: `${origin}/__missing/shot.jpg` }),
  ];
  const franchises = () => [
    franchise("f-kt", "u-anil", "Anil Kumar", "Kochi Tuskers", { paymentScreenshotUrl: shot(origin) }),
    franchise("f-ew", "u-joseph", "Joseph Mathew", "Ernakulam Warriors", { paymentScreenshotUrl: shot(origin) }),
    franchise("f-tt", "u-rahul", "Rahul Varghese", "Thrissur Titans"),
  ];
  return {
    "w3-kpl": base("w3-kpl", "Kochi Premier League", { awards, players: players(), franchises: franchises() }),
    "w3-free": base("w3-free", "Fort Kochi Friendlies", { playerFee: null, franchiseFee: null, organizerUpiId: null }),
    "w3-noupi": base("w3-noupi", "Vyttila Night League", { organizerUpiId: null }),
    "w3-done": base("w3-done", "Kochi Premier League", { status: "COMPLETED", auctionStatus: "COMPLETED", awards, players: players(), franchises: franchises() }),
    "w3-live": base("w3-live", "Kochi Premier League", { auctionStatus: "IN_PROGRESS", awards, players: players(), franchises: franchises() }),
    // The auction starts between loading the page and confirming Mark completed.
    "w3-race": base("w3-race", "Kochi Premier League", { awards }),
    // The new main organizer after a handover sees the notice until they dismiss it.
    "w3-handover": base("w3-handover", "Kochi Premier League", { showHandoverNotice: true }),
    "w3-full": base("w3-full", "Aluva Super League", { playersRequired: 1, franchisesRequired: 1, players: [players()[2]], franchises: [franchises()[2]] }),
  };
}

let state = null;
const follows = new Set(); // `${userId}:${leagueId}`
const blocks = new Map(); // userId -> Set of blocked ids
const reports = new Set(); // `${userId}:${target}` while open
const blockNames = new Map(); // target -> { name, at } (W7 seeds)

function leagues(origin) {
  if (!state) state = fresh(origin);
  return state;
}

/** What the backend returns to this caller. */
function view(league, userId) {
  const sees = (rowUser) => userId !== null && (userId === league.organizerUserId || userId === rowUser);
  return {
    ...league,
    organizerName: userId ? league.organizerName : null,
    showHandoverNotice: userId === league.organizerUserId && league.showHandoverNotice,
    following: userId !== null && follows.has(`${userId}:${league.id}`),
    players: league.players.map((p) => ({
      ...p,
      paymentScreenshotUrl: sees(p.userId) ? p.paymentScreenshotUrl : null,
      leaveRequestedAt: sees(p.userId) ? p.leaveRequestedAt : null,
    })),
    franchises: league.franchises.map((f) => ({
      ...f,
      paymentScreenshotUrl: sees(f.ownerUserId) ? f.paymentScreenshotUrl : null,
      leaveRequestedAt: sees(f.ownerUserId) ? f.leaveRequestedAt : null,
    })),
  };
}

function readJson(req) {
  return new Promise((resolve) => {
    const chunks = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}"));
      } catch {
        resolve({});
      }
    });
  });
}

const empty = (res) => res.writeHead(204).end();

/** Returns true when it handled the request. */
export function handleW3(req, res, url, send, userOf, origin) {
  const path = url.pathname;
  if (path === "/__mock/w3-reset") {
    state = fresh(origin);
    follows.clear();
    // Only the W3 users' blocks: other specs (W7) keep theirs while running in parallel.
    for (const u of ["user-+919876500030", "user-+919876500031", "user-+919876500032"]) blocks.delete(u);
    reports.clear();
    return send(res, 200, {}), true;
  }

  if (path === "/__mock/block-reset") {
    blocks.delete(url.searchParams.get("user"));
    return send(res, 200, {}), true;
  }
  // Seeds a block with a name and date (W7 Blocked people): /__mock/block-seed?user=&target=&name=&at=
  if (path === "/__mock/block-seed") {
    const q = url.searchParams;
    const mine = blocks.get(q.get("user")) ?? new Set();
    blocks.set(q.get("user"), mine);
    mine.add(q.get("target"));
    blockNames.set(q.get("target"), { name: q.get("name"), at: q.get("at") });
    return send(res, 200, {}), true;
  }
  // ---- Blocks ----
  if (path === "/api/v1/blocks" || path.startsWith("/api/v1/blocks/")) {
    const userId = userOf(req);
    if (!userId) return send(res, 401, { code: "INVALID_CREDENTIALS" }), true;
    const mine = blocks.get(userId) ?? new Set();
    blocks.set(userId, mine);
    if (path === "/api/v1/blocks" && req.method === "GET") {
      return send(res, 200, [...mine].map((id) => ({ userId: id, name: blockNames.get(id)?.name ?? null, blockedAt: blockNames.get(id)?.at ?? new Date().toISOString() }))), true;
    }
    const target = decodeURIComponent(path.slice("/api/v1/blocks/".length));
    if (req.method === "PUT") mine.add(target);
    else if (req.method === "DELETE") mine.delete(target);
    return empty(res), true;
  }

  // ---- Reports: one open report per person and target; details "FAIL" makes the server fail ----
  if (path === "/api/v1/reports" && req.method === "POST") {
    const userId = userOf(req);
    if (!userId) return send(res, 401, { code: "INVALID_CREDENTIALS" }), true;
    readJson(req).then((body) => {
      if (body.details === "FAIL") return send(res, 503, { code: "UNAVAILABLE" });
      if (body.reason === "SOMETHING_ELSE" && !body.details) return send(res, 400, { code: "INVALID_REPORT" });
      const key = `${userId}:${body.targetUserId ?? body.targetLeagueId}`;
      if (reports.has(key)) return send(res, 409, { code: "REPORT_ALREADY_OPEN" });
      reports.add(key);
      res.writeHead(201).end();
    });
    return true;
  }

  const m = /^\/api\/v1\/leagues\/(w3-[^/]+)(\/.*)?$/.exec(path);
  if (!m) return false;
  const all = leagues(origin);
  const league = all[m[1]];
  const rest = m[2] ?? "";
  if (!league) return send(res, 404, { code: "NOT_FOUND" }), true;
  const userId = userOf(req);

  if (rest === "" && req.method === "GET") return send(res, 200, view(league, userId)), true;
  if (!userId) return send(res, 401, { code: "INVALID_CREDENTIALS" }), true;
  const isOrg = userId === league.organizerUserId;

  if (rest === "/handover-notice/dismiss" && req.method === "POST") {
    league.showHandoverNotice = false;
    return empty(res), true;
  }
  if (rest === "/follow") {
    if (req.method === "POST") follows.add(`${userId}:${league.id}`);
    else follows.delete(`${userId}:${league.id}`);
    return empty(res), true;
  }
  if (rest === "/complete" && req.method === "PATCH") {
    if (!isOrg) return send(res, 403, { code: "ACCESS_DENIED" }), true;
    if (league.auctionStatus === "IN_PROGRESS" || league.id === "w3-race") return send(res, 409, { code: "AUCTION_IN_PROGRESS" }), true;
    league.status = "COMPLETED";
    return send(res, 200, view(league, userId)), true;
  }
  const uploadUrl = /^\/(payment-screenshot|franchise-logo)-upload-url$/.exec(rest);
  if (uploadUrl && req.method === "POST") {
    const key =
      uploadUrl[1] === "payment-screenshot"
        ? `leagues/${league.id}/payments/${userId}.jpg`
        : `leagues/${league.id}/franchise-logos/${userId}-${crypto.randomUUID()}.jpg`;
    return (
      send(res, 200, {
        uploadUrl: `${origin}/__s3/`,
        fields: { key, policy: "mock-policy", "x-amz-signature": "mock" },
        key,
        expiresAt: new Date(Date.now() + 600_000).toISOString(),
      }),
      true
    );
  }
  if (rest === "/players" && req.method === "POST") {
    readJson(req).then((body) => {
      if (league.status === "COMPLETED") return send(res, 409, { code: "LEAGUE_COMPLETED" });
      if (league.playersRequired !== null && league.players.length >= league.playersRequired) return send(res, 409, { code: "CAPACITY_FULL" });
      if (league.playerFee && !body.paymentScreenshotUrl) return send(res, 400, { code: "PAYMENT_SCREENSHOT_REQUIRED" });
      if (league.players.some((p) => p.userId === userId)) return send(res, 409, { code: "ALREADY_JOINED" });
      const me = profileOf(userId);
      const row = player(`p-${crypto.randomUUID()}`, userId, me.name, me.playingRole, {
        joinedAt: new Date().toISOString(),
        paymentScreenshotUrl: body.paymentScreenshotUrl ?? null,
      });
      league.players.push(row);
      send(res, 201, row);
    });
    return true;
  }
  if (rest === "/franchises" && req.method === "POST") {
    readJson(req).then((body) => {
      const name = typeof body.name === "string" ? body.name.trim() : "";
      if (!name) return send(res, 400, { code: "VALIDATION_FAILED" });
      if (name === "Too Many") return send(res, 429, { code: "RATE_LIMIT_EXCEEDED" });
      if (league.franchisesRequired !== null && league.franchises.length >= league.franchisesRequired) return send(res, 409, { code: "CAPACITY_FULL" });
      if (league.franchiseFee && !body.paymentScreenshotUrl) return send(res, 400, { code: "PAYMENT_SCREENSHOT_REQUIRED" });
      const row = franchise(`f-${crypto.randomUUID()}`, userId, profileOf(userId).name, name, {
        joinedAt: new Date().toISOString(),
        logoUrl: body.logoUrl ?? null,
        paymentScreenshotUrl: body.paymentScreenshotUrl ?? null,
      });
      league.franchises.push(row);
      send(res, 201, row);
    });
    return true;
  }
  const row = /^\/(players|franchises)\/([^/]+)(\/leave-request(?:\/(approve|dismiss))?)?$/.exec(rest);
  if (row) {
    const [, kind, rowId, leave, decision] = row;
    const list = league[kind];
    const index = list.findIndex((r) => r.id === rowId);
    if (index < 0) return send(res, 404, { code: "NOT_FOUND" }), true;
    const target = list[index];
    const owner = kind === "players" ? target.userId : target.ownerUserId;
    if (!leave && req.method === "DELETE") {
      if (!isOrg) return send(res, 403, { code: "ACCESS_DENIED" }), true;
      list.splice(index, 1);
      return empty(res), true;
    }
    if (leave && !decision && req.method === "POST") {
      if (owner !== userId) return send(res, 403, { code: "ACCESS_DENIED" }), true;
      target.leaveRequestedAt = new Date().toISOString();
      return empty(res), true;
    }
    if (decision && req.method === "POST") {
      if (!isOrg) return send(res, 403, { code: "ACCESS_DENIED" }), true;
      if (!target.leaveRequestedAt) return send(res, 409, { code: "NO_LEAVE_REQUEST_PENDING" }), true;
      if (decision === "approve") list.splice(index, 1);
      else target.leaveRequestedAt = null;
      return empty(res), true;
    }
  }
  return send(res, 404, { code: "NOT_FOUND" }), true;
}
