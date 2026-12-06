/**
 * Mock backend for the live auction room (docs/WEB-W5.md D27–D29): one league `w6-room` with a small
 * auction state machine and a live SSE stream. `/__mock/w6-reset` starts over; `/__mock/w6-bid?f=kt&amount=2000`
 * places a bid as another franchise (the test's second bidder); `/__mock/w6-state` returns the raw state.
 *
 * Users: +919876500060 organizer; +919876500061 owns Thrissur Titans (tt); +919876500062 a visitor.
 */
import { league } from "./mock-w4.mjs";

const ORG = "user-+919876500060";
const OWNER = "user-+919876500061";
const BASE = 1000;
const RANGES = [{ upTo: 10000, step: 500 }, { upTo: 25000, step: 1000 }];
const ABOVE = 2500;
const PURSE = 100000;
const SQUAD_MAX = 8;

const FRANCHISES = [
  { id: "tt", name: "Thrissur Titans", ownerUserId: OWNER },
  { id: "kt", name: "Kochi Tuskers", ownerUserId: "u-anil" },
  { id: "ew", name: "Ernakulam Warriors", ownerUserId: "u-joseph" },
];
const POOL = [
  ["p1", "Arjun Menon", "ALL_ROUNDER"],
  ["p2", "Sanju Krishnan", "BATSMAN"],
  ["p3", "Fahad Rahman", "BOWLER"],
];

function segment(amount) {
  let from = BASE;
  for (const r of RANGES) {
    if (amount < r.upTo) return { from, to: r.upTo, step: r.step };
    from = r.upTo;
  }
  return { from, to: null, step: ABOVE };
}
function nextAbove(amount) {
  if (amount < BASE) return BASE;
  const s = segment(amount);
  const next = s.from + (Math.floor((amount - s.from) / s.step) + 1) * s.step;
  return s.to !== null && next > s.to ? s.to : next;
}
const onLadder = (a) => a >= BASE && Number.isInteger(a) && (a - segment(a).from) % segment(a).step === 0;

let s;
function reset() {
  s = {
    status: "NOT_STARTED",
    players: POOL.map(([id, name, role]) => ({ id, name, role, state: "pool", franchiseId: null, price: null })),
    current: null, // { playerId, bid, leader }
    bids: [],
    allowExceed: false,
    last: null,
    history: [],
  };
}
reset();

const spent = (fid) => s.players.filter((p) => p.state === "sold" && p.franchiseId === fid).reduce((a, p) => a + p.price, 0);
const won = (fid) => s.players.filter((p) => p.state === "sold" && p.franchiseId === fid);

function view() {
  const cur = s.current ? s.players.find((p) => p.id === s.current.playerId) : null;
  const leader = s.current?.leader ? FRANCHISES.find((f) => f.id === s.current.leader) : null;
  return {
    auctionStatus: s.status,
    currentPlayerId: cur?.id ?? null,
    currentPlayerName: cur?.name ?? null,
    currentBidAmount: s.current?.bid ?? null,
    currentLeadingFranchiseId: leader?.id ?? null,
    currentLeadingFranchiseName: leader?.name ?? null,
    allowExceedPurse: s.allowExceed,
    recentBids: s.current ? s.bids.slice().reverse() : [],
    currentPlayerPhotoUrl: null,
    currentPlayerPhotoRemoved: false,
    currentPlayerRole: cur?.role ?? null,
    playersTotal: s.players.length,
    playersSold: s.players.filter((p) => p.state === "sold").length,
    playersPending: s.players.filter((p) => p.state === "pool").length + (cur ? 1 : 0),
    lastResult: s.current ? null : s.last,
    canAnyoneBid: true,
    franchisesTotal: FRANCHISES.length,
    squadsFull: 0,
    purseBelowBase: 0,
  };
}
function results() {
  return {
    auctionStatus: s.status,
    franchises: FRANCHISES.map((f) => ({
      franchiseId: f.id,
      franchiseName: f.name,
      playersWon: won(f.id).map((p) => ({ playerId: p.id, userId: `u-${p.id}`, playerName: p.name, soldPrice: p.price, photoUrl: null, photoRemoved: false, deleted: false })),
      purseSpent: spent(f.id),
      purseRemaining: PURSE - spent(f.id),
      belowSquadMin: false,
    })),
  };
}

const streams = new Set();
// Like the backend's heartbeat (AuctionBroadcastService.heartbeat): the latest state again every 2 s.
setInterval(() => {
  if (streams.size) broadcast();
}, 2000).unref();
function broadcast() {
  const data = `event: auction-state\ndata: ${JSON.stringify(view())}\n\n`;
  for (const res of streams) res.write(data);
}

function bid(fid, amount) {
  if (s.status !== "IN_PROGRESS" || !s.current) return [409, { code: "AUCTION_NO_PLAYER_OPEN" }];
  if (s.current.leader === fid) return [409, { code: "ALREADY_LEADING" }];
  const minimum = s.current.bid === null ? BASE : nextAbove(s.current.bid);
  if (amount < minimum) return [409, { code: "BID_TOO_LOW" }];
  if (!onLadder(amount)) return [400, { code: "BID_NOT_ON_LADDER" }];
  if (won(fid).length >= SQUAD_MAX) return [409, { code: "SQUAD_FULL" }];
  if (!s.allowExceed && amount > PURSE - spent(fid)) return [409, { code: "PURSE_EXCEEDED" }];
  s.current.bid = amount;
  s.current.leader = fid;
  s.bids.push({ franchiseId: fid, franchiseName: FRANCHISES.find((f) => f.id === fid).name, amount, placedAt: new Date().toISOString() });
  return [200, view()];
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

/** Returns true when it handled the request. */
export function handleW6(req, res, url, send, userOf) {
  const path = url.pathname;
  if (path === "/__mock/w6-reset") {
    reset();
    broadcast();
    return send(res, 200, {}), true;
  }
  if (path === "/__mock/w6-state") return send(res, 200, s), true;
  if (path === "/__mock/w6-bid") {
    const [status, body] = bid(url.searchParams.get("f"), Number(url.searchParams.get("amount")));
    if (status === 200) broadcast();
    return send(res, status, body), true;
  }
  const m = /^\/api\/v1\/leagues\/w6-room(\/.*)?$/.exec(path);
  if (!m) return false;
  const rest = m[1] ?? "";
  if (rest === "" && req.method === "GET") {
    return (
      send(
        res,
        200,
        league("w6-room", "Kochi Premier League", {
          organizerUserId: ORG,
          auctionStatus: s.status,
          auctionBasePrice: BASE,
          auctionBidIncrement: ABOVE,
          auctionBidRanges: RANGES,
          auctionPurse: PURSE,
          auctionSquadMin: 6,
          auctionSquadMax: SQUAD_MAX,
          franchises: FRANCHISES.map((f) => ({ ...f, ownerName: f.name, logoUrl: null, joinedAt: "2026-09-20T10:00:00Z", paymentScreenshotUrl: null, leaveRequestedAt: null, ownerDeleted: false, logoRemoved: false })),
        }),
      ),
      true
    );
  }
  if (rest === "/auction/stream") {
    res.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-cache", connection: "keep-alive", "access-control-allow-origin": "*" });
    res.write(`event: auction-state\ndata: ${JSON.stringify(view())}\n\n`);
    streams.add(res);
    req.on("close", () => streams.delete(res));
    return true;
  }
  if (rest === "/auction/results") return send(res, 200, results()), true;

  const userId = userOf(req);
  if (!userId) return send(res, 401, { code: "INVALID_CREDENTIALS" }), true;
  const done = (status, body) => {
    if (status === 200) broadcast();
    send(res, status, body);
  };
  if (rest === "/auction/bids" && req.method === "POST") {
    readJson(req).then((body) => {
      const f = FRANCHISES.find((x) => x.id === body.franchiseId);
      if (!f || f.ownerUserId !== userId) return send(res, 403, { code: "ACCESS_DENIED" });
      done(...bid(f.id, Number(body.amount)));
    });
    return true;
  }
  if (userId !== ORG) return send(res, 403, { code: "ACCESS_DENIED" }), true;
  const action = /^\/auction\/(start|next-player|sold|unsold|undo|end|toggle-exceed-purse)$/.exec(rest)?.[1];
  if (!action || req.method !== "POST") return send(res, 404, { code: "NOT_FOUND" }), true;
  if (action === "toggle-exceed-purse") {
    readJson(req).then((body) => {
      s.allowExceed = Boolean(body.allow);
      done(200, view());
    });
    return true;
  }
  if (action === "start") {
    if (s.status !== "NOT_STARTED") return done(409, { code: "AUCTION_ALREADY_STARTED" }), true;
    s.status = "IN_PROGRESS";
    return done(200, view()), true;
  }
  if (s.status === "NOT_STARTED") return done(409, { code: "AUCTION_NOT_IN_PROGRESS" }), true;
  if (action === "next-player") {
    if (s.current) return done(409, { code: "AUCTION_PLAYER_ALREADY_OPEN" }), true;
    const p = s.players.find((x) => x.state === "pool");
    if (!p) return done(409, { code: "AUCTION_NOT_READY" }), true;
    s.current = { playerId: p.id, bid: null, leader: null };
    s.bids = [];
    p.state = "up";
    return done(200, view()), true;
  }
  if (action === "sold" || action === "unsold") {
    if (!s.current) return done(409, { code: "AUCTION_NO_PLAYER_OPEN" }), true;
    if (action === "sold" && s.current.bid === null) return done(409, { code: "NO_BIDS_TO_SELL" }), true;
    const p = s.players.find((x) => x.id === s.current.playerId);
    const f = FRANCHISES.find((x) => x.id === s.current.leader);
    s.history.push(JSON.stringify(s.players));
    if (action === "sold") Object.assign(p, { state: "sold", franchiseId: f.id, price: s.current.bid });
    else p.state = "unsold";
    s.last = { playerName: p.name, sold: action === "sold", franchiseName: action === "sold" ? f.name : null, amount: action === "sold" ? s.current.bid : null };
    s.current = null;
    return done(200, view()), true;
  }
  if (action === "undo") {
    const prev = s.history.pop();
    if (!prev) return done(409, { code: "NOTHING_TO_UNDO" }), true;
    s.players = JSON.parse(prev);
    s.last = null;
    if (s.status === "COMPLETED") s.status = "IN_PROGRESS";
    return done(200, view()), true;
  }
  if (action === "end") {
    if (s.status !== "IN_PROGRESS") return done(409, { code: "AUCTION_NOT_IN_PROGRESS" }), true;
    for (const p of s.players) if (p.state === "pool" || p.state === "up") p.state = "unsold";
    s.current = null;
    s.status = "COMPLETED";
    return done(200, view()), true;
  }
  return false;
}
